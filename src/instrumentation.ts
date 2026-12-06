/**
 * Startup checks. Runs once when the Node server boots (not during `next build`).
 *
 * Production configuration is validated here so a misconfigured deployment
 * fails fast instead of silently running with weak secrets.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.NODE_ENV !== "production") return;

  const problems: string[] = [];
  const sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) {
    problems.push("SESSION_SECRET is required in production (generate with: openssl rand -hex 32)");
  } else if (sessionSecret.length < 32) {
    problems.push("SESSION_SECRET must be at least 32 characters in production");
  }

  if (process.env.CRON_SECRET && process.env.CRON_SECRET.length < 24) {
    problems.push("CRON_SECRET should be at least 24 characters");
  }

  if (!process.env.APP_URL) {
    console.warn("[startup] APP_URL is not set; invite and password-reset links may be wrong.");
  }

  if (!process.env.CRON_SECRET) {
    console.warn("[startup] CRON_SECRET is not set; /api/cron/* will return 503.");
  }

  if (problems.length > 0) {
    console.error(`Invalid production configuration:\n- ${problems.join("\n- ")}`);
    // Next.js catches errors thrown from instrumentation and may keep the
    // process alive without serving requests. Exit explicitly so the platform
    // marks the deployment unhealthy instead of leaving a half-started server.
    process.exit(1);
  }
}

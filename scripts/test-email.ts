/**
 * Send a test email through the configured SMTP provider.
 *
 *   npm run email:test -- you@gmail.com
 *
 * Loads .env.local / .env (the same files Next.js reads), so you can verify
 * Gmail/Google Workspace SMTP settings without triggering an app workflow.
 */
import fs from "node:fs";
import path from "node:path";

function loadEnvFile(file: string): void {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

async function main() {
  const to = process.argv[2] || process.env.SMTP_USER;
  if (!to) {
    console.error("Usage: npm run email:test -- recipient@example.com");
    process.exitCode = 1;
    return;
  }

  const { isEmailConfigured, sendEmail } = await import("@/lib/notifications/channels");
  if (!isEmailConfigured()) {
    console.error(
      "SMTP is not configured. Set SMTP_HOST and SMTP_FROM (plus SMTP_USER/SMTP_PASS) in .env.local.",
    );
    process.exitCode = 1;
    return;
  }

  const result = await sendEmail({
    to,
    subject: "RentEase BD SMTP test",
    text: "If you received this, RentEase BD can send email through your SMTP account.",
  });
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== "sent") process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

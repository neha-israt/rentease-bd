import { getDb } from "@/lib/db";
import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/api";
import { completeOnboarding } from "@/lib/services/auth";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user } = await requireApiUser();
    completeOnboarding(getDb(), user.id);
    return jsonOk({ completed: true });
  } catch (error) {
    return handleApiError(error);
  }
}

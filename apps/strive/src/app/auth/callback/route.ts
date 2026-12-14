import { finishAuthCallback } from "@repo/platform/auth-callback";

export async function GET(request: Request) {
  return finishAuthCallback(request);
}

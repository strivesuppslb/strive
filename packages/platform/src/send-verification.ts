import { sendVerificationEmailAction } from "./actions/auth";

export async function sendVerificationEmail(email: string) {
  return sendVerificationEmailAction(email);
}

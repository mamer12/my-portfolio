/**
 * The mail service behind the contact form. No "use client" here: the server asks `mailReady` which of the two
 * contact panels to draw, the browser calls `sendMail`.
 */
const SERVICE_ID = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ?? "";
const TEMPLATE_ID = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ?? "";
const PUBLIC_KEY = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ?? "";

/** Without all three keys the panel offers the address instead of a form. */
export const mailReady = [SERVICE_ID, TEMPLATE_ID, PUBLIC_KEY].every((key) => key.trim() !== "");

/** https://www.emailjs.com/docs/rest-api/send-form/ */
export const MAIL_SERVICE = "https://api.emailjs.com";
const GIVE_UP_AFTER = 15000;

export interface Letter {
  readonly from_name: string;
  readonly reply_to: string;
  readonly message: string;
}

/**
 * sent: the service took the letter. failed: it certainly did not.
 * unsure: it did not answer in time. The request is stopped, but the letter may already have been taken.
 */
export type Outcome = "sent" | "failed" | "unsure";

export async function sendMail(letter: Letter, giveUpAfter: number = GIVE_UP_AFTER): Promise<Outcome> {
  const body = new FormData();
  const fields = { ...letter, service_id: SERVICE_ID, template_id: TEMPLATE_ID, user_id: PUBLIC_KEY };
  Object.entries(fields).forEach(([name, value]) => body.append(name, value));
  const patience = new AbortController();
  const timer = setTimeout(() => patience.abort(), giveUpAfter);
  try {
    const answer = await fetch(`${MAIL_SERVICE}/api/v1.0/email/send-form`, { method: "POST", body, signal: patience.signal });
    if (answer.ok) return "sent";
    console.error("The mail service refused the message", answer.status);
    return "failed";
  } catch (error) {
    if (patience.signal.aborted) return "unsure";
    console.error("The message could not be sent", error);
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}

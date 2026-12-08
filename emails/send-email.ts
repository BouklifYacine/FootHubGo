import type { ReactElement } from "react";
import { Resend } from "resend";
import { loggableError } from "@/lib/errors";

// Created on first send: importing this file must not require the API key (build without secrets).
let resend: Resend | undefined;
const FROM = process.env.RESEND_FROM_EMAIL || "FootHubGo <no-reply@localhost>";

/**
 * Sends a React Email template. Never throws: an email failure is logged
 * but must not break the action that triggered it.
 */
export async function sendEmail({
  to,
  subject,
  email,
  headers,
}: {
  to: string;
  subject: string;
  email: ReactElement;
  /** Extra headers, e.g. List-Unsubscribe. */
  headers?: Record<string, string>;
}) {
  try {
    resend ??= new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({ from: FROM, to, subject, react: email, headers });
    // Resend's messages can quote the recipient: only the error kind and status are logged.
    if (error) console.error("[email]", { name: error.name, statusCode: (error as { statusCode?: unknown }).statusCode });
    return !error;
  } catch (error) {
    console.error("[email]", loggableError(error));
    return false;
  }
}

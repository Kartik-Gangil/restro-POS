export interface SendPasswordResetEmailInput {
  readonly to: string;
  readonly resetUrl: string;
  readonly name?: string | null;
}

export interface SendEmailResult {
  readonly sent: boolean;
  readonly reason?: "NOT_CONFIGURED" | "PROVIDER_ERROR";
}

/**
 * Send a password reset email via Resend HTTP API when RESEND_API_KEY and
 * EMAIL_FROM are configured. Otherwise logs the link server-side so local/dev
 * testing still works without adding an npm dependency.
 */
export const sendPasswordResetEmail = async (
  input: SendPasswordResetEmailInput,
): Promise<SendEmailResult> => {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    console.warn(
      `[password-reset] RESEND_API_KEY/EMAIL_FROM not set. Reset URL for ${input.to}: ${input.resetUrl}`,
    );
    return { sent: false, reason: "NOT_CONFIGURED" };
  }

  const greeting = input.name ? `Hi ${input.name},` : "Hi,";
  const text = [
    greeting,
    "",
    "We received a request to reset your password for your POS account.",
    "Use the link below within 30 minutes to set a new password:",
    "",
    input.resetUrl,
    "",
    "If you didn't request this, you can safely ignore this email.",
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: "Reset your password",
        text,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error(
        `[password-reset] Resend error ${response.status}: ${body}`,
      );
      return { sent: false, reason: "PROVIDER_ERROR" };
    }
    return { sent: true };
  } catch (error: unknown) {
    console.error("[password-reset] Failed to send email:", error);
    return { sent: false, reason: "PROVIDER_ERROR" };
  }
};

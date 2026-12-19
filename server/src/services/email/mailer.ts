export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Same key ⇒ the provider sends at most once (protects against retries and double submits). */
  idempotencyKey: string;
}

export interface Mailer {
  /** Resolves when the provider accepted the message; rejects otherwise. */
  send(message: EmailMessage): Promise<void>;
}

export class MailerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MailerError";
  }
}

const RESEND_URL = "https://api.resend.com/emails";

/**
 * Sends through Resend's REST API with plain `fetch`: one endpoint, so the SDK
 * isn't worth a dependency. Errors carry the HTTP status only, never the
 * response body or the key, so nothing sensitive reaches the logs.
 */
export class ResendMailer implements Mailer {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly timeoutMs = 10_000,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": message.idempotencyKey,
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) throw new MailerError(`Resend answered ${res.status}`);
  }
}

/** Test double: records messages instead of sending them. */
export class MemoryMailer implements Mailer {
  readonly sent: EmailMessage[] = [];
  constructor(private readonly fail = false) {}

  send(message: EmailMessage): Promise<void> {
    if (this.fail) return Promise.reject(new MailerError("Resend answered 500"));
    this.sent.push(message);
    return Promise.resolve();
  }
}

import type { Env } from '../config/env.js';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export class ResendEmailSender implements EmailSender {
  constructor(private apiKey: string, private from: string) {}

  async send(message: EmailMessage) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });
    if (!response.ok) {
      throw new Error(`Email delivery failed with status ${response.status}`);
    }
  }
}

/** Development sender. Messages are kept in memory so tests can read them; they are not printed. */
export class MemoryEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];

  constructor(private printToConsole = false) {}

  async send(message: EmailMessage) {
    this.sent.push(message);
    if (this.printToConsole) {
      console.log(`[development email] To: ${message.to}\nSubject: ${message.subject}\n${message.text}`);
    }
  }
}

export function createEmailSender(env: Env): EmailSender {
  if (env.EMAIL_DRIVER === 'resend') return new ResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM);
  return new MemoryEmailSender(env.NODE_ENV === 'development');
}

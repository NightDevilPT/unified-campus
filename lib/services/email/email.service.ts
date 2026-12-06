import nodemailer, { type Transporter } from "nodemailer";
import { config } from "@/config";
import { logger } from "@/lib/services/logger/logger.service";
import type { SendMailInput, SendMailResult } from "./types";

const log = logger.child("email");

export class EmailService {
  private transporter?: Transporter;

  // Created on first use, so importing this file never fails when the email settings are missing.
  private get mailer(): Transporter {
    this.transporter ??= nodemailer.createTransport({
      service: "gmail",
      auth: { user: config.email.user, pass: config.email.password },
    });
    return this.transporter;
  }

  // Sends one mail from EMAIL_ID. Logs the result and throws if sending fails.
  async send({ to, subject, text, html, cc, bcc }: SendMailInput): Promise<SendMailResult> {
    try {
      const info = await this.mailer.sendMail({ from: config.email.user, to, subject, text, html, cc, bcc });
      log.success("mail sent", { to, subject, messageId: info.messageId });
      return { messageId: info.messageId };
    } catch (err) {
      log.error("mail failed", { to, subject, reason: err instanceof Error ? err.message : err });
      throw err;
    }
  }
}

export const emailService = new EmailService();

import type { MailTemplate } from "../types";
import { mailButton, mailLayout, mailNote, mailParagraph } from "./layout";

export type ResetPasswordParams = {
  name: string;
  link: string; // page where the new password is set; carries the one-time token
  minutes: number; // how long the link works
};

export const resetPasswordTemplate = ({ name, link, minutes }: ResetPasswordParams): MailTemplate => ({
  subject: "Reset your Unified-Campus password",
  html: mailLayout({
    title: "Reset your password",
    preheader: `This link works once and for ${minutes} minutes.`,
    body:
      mailParagraph(`Hello ${name}, use the button below to choose a new password. The link works once and for ${minutes} minutes.`) +
      mailButton("Choose a new password", link) +
      mailNote(`If the button does not work, copy this link into your browser: ${link}`) +
      mailNote("If you did not ask for this, you can ignore this email. Your password stays the same."),
  }),
  text: `Hello ${name}, choose a new password at ${link} . The link works once and for ${minutes} minutes. If you did not ask for this, ignore this email.`,
});

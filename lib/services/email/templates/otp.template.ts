import type { MailTemplate } from "../types";
import { mailDetails, mailLayout, mailNote, mailParagraph } from "./layout";

export type OtpParams = {
  name: string;
  code: string;
  minutes: number; // how long the code works
};

export const otpTemplate = ({ name, code, minutes }: OtpParams): MailTemplate => ({
  subject: "Your Unified-Campus sign-in code",
  html: mailLayout({
    title: "Your sign-in code",
    preheader: `Your code is ${code}. It works for ${minutes} minutes.`,
    body:
      mailParagraph(`Hello ${name}, use this code to sign in. It works once and for ${minutes} minutes.`) +
      mailDetails([["Sign-in code", code]]) +
      mailNote("If you did not ask for this code, you can ignore this email. Never share it with anyone."),
  }),
  text: `Hello ${name}, your Unified-Campus sign-in code is ${code}. It works once and for ${minutes} minutes. If you did not ask for it, ignore this email.`,
});

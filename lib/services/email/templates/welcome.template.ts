import type { MailTemplate } from "../types";
import { mailButton, mailDetails, mailLayout, mailNote, mailParagraph } from "./layout";

// Placeholders from the wireframe "Welcome, Tenant Admin": name, institution, link, end date.
export type WelcomeParams = {
  name: string;
  institution: string;
  link: string; // sign-in page
  endDate: string; // subscription end date, already formatted (e.g. "31 Dec 2026")
};

export const welcomeTemplate = ({ name, institution, link, endDate }: WelcomeParams): MailTemplate => ({
  subject: "Welcome to Unified-Campus",
  html: mailLayout({
    title: "Welcome to Unified-Campus",
    preheader: `Your institution ${institution} is ready. Sign in to get started.`,
    body:
      mailParagraph(`Hello ${name}, your institution is ready. Sign in at the link below with your temporary password.`) +
      mailDetails([
        ["Institution", institution],
        ["Active until", endDate],
      ]) +
      mailButton("Sign in", link) +
      mailNote(`If the button does not work, copy this link into your browser: ${link}`),
  }),
  text: `Hello ${name}, your institution ${institution} is ready (active until ${endDate}). Sign in at ${link} with your temporary password.`,
});

import type { MailTemplate } from "../types";
import { mailButton, mailLayout, mailNote, mailParagraph } from "./layout";

export type AdminInviteParams = {
  name: string;
  link: string; // page where the password is chosen; carries the one-time token
  minutes: number; // how long the link works
  invitedBy: string | null; // name of the admin who added this person
};

export const adminInviteTemplate = ({
  name,
  link,
  minutes,
  invitedBy,
}: AdminInviteParams): MailTemplate => ({
  subject: "You were added to the Unified-Campus Super Admin portal",
  html: mailLayout({
    title: "Welcome to Unified-Campus",
    preheader: `Choose your password. The link works once and for ${minutes} minutes.`,
    body:
      mailParagraph(
        `Hello ${name}, ${invitedBy ? `${invitedBy} added you` : "you were added"} as a platform admin. Use the button below to choose your password and sign in. The link works once and for ${minutes} minutes.`,
      ) +
      mailButton("Choose your password", link) +
      mailNote(
        `If the button does not work, copy this link into your browser: ${link}`,
      ) +
      mailNote("If you were not expecting this, you can ignore this email."),
  }),
  text: `Hello ${name}, ${invitedBy ? `${invitedBy} added you` : "you were added"} as a platform admin. Choose your password at ${link} . The link works once and for ${minutes} minutes. If you were not expecting this, ignore this email.`,
});

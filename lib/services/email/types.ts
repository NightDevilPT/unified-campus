export type SendMailInput = {
  to: string | string[];
  subject: string;
  text?: string; // plain text body
  html?: string; // html body
  cc?: string | string[];
  bcc?: string | string[];
};

export type SendMailResult = {
  messageId: string;
};

// What a template returns. Spread it into send(): emailService.send({ to, ...template }).
export type MailTemplate = {
  subject: string;
  html: string;
  text: string; // plain-text version for clients that do not show html
};

import { escapeHtml } from "@/utils/html";

// App theme colours as hex (email clients do not support oklch). Source: app/globals.css.
const COLOR = {
  text: "#0a0a0a", // --foreground
  muted: "#737373", // --muted-foreground
  background: "#f5f5f5", // --muted
  card: "#ffffff", // --card
  border: "#e5e5e5", // --border
  primary: "#4f39f6", // --primary
  onPrimary: "#fafafa", // --primary-foreground
};
const FONT = "'Nunito Sans', Arial, Helvetica, sans-serif";
const APP_NAME = "Unified-Campus";

// Email clients only support table layouts and inline styles, so everything below uses both.

// Paragraph. The text is escaped.
export const mailParagraph = (text: string) => `<p style="margin:0 0 16px;">${escapeHtml(text)}</p>`;

// Small grey text (for hints such as "copy this link"). The text is escaped.
export const mailNote = (text: string) =>
  `<p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:${COLOR.muted};word-break:break-all;">${escapeHtml(text)}</p>`;

// Button built as a table cell, so the colour and rounded corners also work in Outlook. Only http(s) links.
export const mailButton = (label: string, url: string) => {
  if (!/^https?:$/.test(new URL(url).protocol)) throw new Error("Mail button url must be http or https");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
<td align="center" bgcolor="${COLOR.primary}" style="background:${COLOR.primary};border-radius:8px;">
<a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:15px;font-weight:700;line-height:1.2;color:${COLOR.onPrimary};text-decoration:none;border-radius:8px;">${escapeHtml(label)}</a>
</td></tr></table>`;
};

// Bordered table of label / value rows (for example Institution, Active until).
export const mailDetails = (rows: [label: string, value: string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border:1px solid ${COLOR.border};border-radius:8px;border-collapse:separate;">${rows
    .map(([label, value], i) => {
      const top = i === 0 ? "" : `border-top:1px solid ${COLOR.border};`;
      return `<tr><td width="40%" style="padding:10px 14px;${top}font-size:13px;color:${COLOR.muted};">${escapeHtml(label)}</td><td style="padding:10px 14px;${top}font-size:14px;font-weight:700;">${escapeHtml(value)}</td></tr>`;
    })
    .join("")}</table>`;

// The page every mail is built on: header, content card and footer.
// `body` is html made from the helpers above (already escaped). `preheader` is the inbox preview text.
export const mailLayout = ({ title, preheader = "", body }: { title: string; preheader?: string; body: string }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
<title>${escapeHtml(title)}</title>
<style>
body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table,td{mso-table-lspace:0;mso-table-rspace:0}
@media only screen and (max-width:600px){.px{padding-left:20px!important;padding-right:20px!important}}
</style>
</head>
<body style="margin:0;padding:0;width:100%;background:${COLOR.background};font-family:${FONT};color:${COLOR.text};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.background};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:${COLOR.card};border:1px solid ${COLOR.border};border-radius:10px;border-collapse:separate;">
<tr><td class="px" style="padding:20px 28px;border-bottom:1px solid ${COLOR.border};font-size:18px;font-weight:700;color:${COLOR.primary};">${APP_NAME}</td></tr>
<tr><td class="px" style="padding:28px;font-size:15px;line-height:1.6;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">${escapeHtml(title)}</h1>
${body}
</td></tr>
<tr><td class="px" style="padding:16px 28px;border-top:1px solid ${COLOR.border};font-size:12px;line-height:1.5;color:${COLOR.muted};">This is an automated message from ${APP_NAME}. Please do not reply.</td></tr>
</table>
</td></tr></table>
</body>
</html>`;

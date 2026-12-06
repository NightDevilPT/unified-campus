import { z } from "zod";
import type { Parsed } from "./types";

// Shared by the API and the forms in the browser, so this file must not import config or anything
// server-only. The password limits live here for that reason.
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;
export const OTP_LENGTH = 6;

const emailField = z.string("Enter a valid email address.").trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(254, "Enter a valid email address."));

const newPasswordField = z
  .string(`Use ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`)
  .min(MIN_PASSWORD_LENGTH, `Use ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`)
  .max(MAX_PASSWORD_LENGTH, `Use ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`)
  .regex(/[A-Za-z]/, "Use at least one letter and one number.")
  .regex(/\d/, "Use at least one letter and one number.");

export const loginSchema = z.object({
  email: emailField,
  password: z.string("Enter your password.").min(1, "Enter your password.").max(MAX_PASSWORD_LENGTH, "Enter your password."),
});

export const emailSchema = z.object({ email: emailField }); // ask for a sign-in code, forgot password

export const otpSchema = z.object({
  email: emailField,
  code: z.string("Enter the code from the email.").trim().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code from the email.`),
});

export const resetPasswordSchema = z.object({
  token: z.string("This link is not valid.").regex(/^[a-f0-9]{64}$/, "This link is not valid."),
  newPassword: newPasswordField,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type EmailInput = z.infer<typeof emailSchema>;
export type OtpInput = z.infer<typeof otpSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

// Runs a schema and returns the field errors in the shape the API sends (one message per field).
const parse = <T>(schema: z.ZodType<T>, body: unknown): Parsed<T> => {
  const result = schema.safeParse(body);
  if (result.success) return { ok: true, value: result.data };
  const seen = new Set<string>();
  const errors = result.error.issues
    .map((i) => ({ field: i.path.join(".") || "body", message: i.message }))
    .filter((e) => !seen.has(e.field) && seen.add(e.field));
  return { ok: false, errors };
};

export const parseLogin = (body: unknown): Parsed<LoginInput> => parse(loginSchema, body);
export const parseEmail = (body: unknown): Parsed<EmailInput> => parse(emailSchema, body);
export const parseOtp = (body: unknown): Parsed<OtpInput> => parse(otpSchema, body);
export const parseResetPassword = (body: unknown): Parsed<ResetPasswordInput> => parse(resetPasswordSchema, body);

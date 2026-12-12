"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { usePlatformAuth } from "@/components/context/platform-auth-context";
import FormField from "@/components/shared/form-field";
import FormPanel from "@/components/shared/form-panel";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const PlatformForgotPasswordPage = () => {
  const { forgotPassword } = usePlatformAuth().actions;
  const [email, setEmail] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await forgotPassword.run({ email });
  };

  const general =
    forgotPassword.isFailed && !forgotPassword.error?.details?.length
      ? forgotPassword.message
      : null;

  return (
    <FormPanel
      title="Forgot password?"
      description="Enter your email and we will send you a link to set a new one."
      formId="platform-forgot-password"
      onSubmit={submit}
      actions={
        !forgotPassword.isSuccess && (
          <Button
            type="submit"
            form="platform-forgot-password"
            size="lg"
            disabled={forgotPassword.isPending}
          >
            {forgotPassword.isPending ? "Sending…" : "Send reset link"}
          </Button>
        )
      }
      footer={
        <Link
          href="/platform/auth/login"
          className="text-[13px] text-primary hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      {forgotPassword.isSuccess ? (
        <FieldDescription>{forgotPassword.message}</FieldDescription>
      ) : (
        <>
          <FormField name="email" label="Email" error={forgotPassword.error}>
            {(control) => (
              <Input
                {...control}
                type="email"
                autoComplete="username"
                placeholder="owner@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </FormField>
          <FieldError>{general}</FieldError>
        </>
      )}
    </FormPanel>
  );
};

export default PlatformForgotPasswordPage;

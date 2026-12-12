"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { usePlatformAuth } from "@/components/context/platform-auth-context";
import FormField from "@/components/shared/form-field";
import FormPanel from "@/components/shared/form-panel";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MIN_PASSWORD_LENGTH } from "@/lib/platform-auth/validation";

const PlatformResetPasswordPage = () => {
  const token = useSearchParams().get("token") ?? "";
  const { resetPassword } = usePlatformAuth().actions;
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm !== "" && confirm !== newPassword;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (mismatch) return;
    await resetPassword.run({ token, newPassword });
  };

  // No field error means the link itself is wrong or used up; the server's message goes under the form.
  const general =
    resetPassword.isFailed &&
    !resetPassword.error?.details?.some((d) => d.field === "newPassword")
      ? resetPassword.message
      : null;

  return (
    <FormPanel
      title="Set a new password"
      description={`Use at least ${MIN_PASSWORD_LENGTH} characters, with a letter and a number.`}
      formId="platform-reset-password"
      onSubmit={submit}
      actions={
        !resetPassword.isSuccess && (
          <Button
            type="submit"
            form="platform-reset-password"
            size="lg"
            disabled={resetPassword.isPending || !token || mismatch}
          >
            {resetPassword.isPending ? "Saving…" : "Save password"}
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
      {resetPassword.isSuccess ? (
        <FieldDescription>{resetPassword.message}</FieldDescription>
      ) : (
        <>
          <FormField
            name="newPassword"
            label="New password"
            error={resetPassword.error}
          >
            {(control) => (
              <Input
                {...control}
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            )}
          </FormField>
          <FormField name="confirm" label="Confirm password">
            {(control) => (
              <Input
                {...control}
                aria-invalid={mismatch}
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            )}
          </FormField>
          {mismatch && <FieldError>The passwords do not match.</FieldError>}
          <FieldError>{general}</FieldError>
        </>
      )}
    </FormPanel>
  );
};

export default PlatformResetPasswordPage;

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { usePlatformAuth } from "@/components/context/platform-auth-context";
import FormField from "@/components/shared/form-field";
import FormPanel from "@/components/shared/form-panel";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const LoginForm = () => {
  const router = useRouter();
  const next = useSearchParams().get("next");
  // Only go back to a platform page of ours; anything else (another site) goes to the dashboard.
  const target =
    next?.startsWith("/platform/") && !next.startsWith("//")
      ? next
      : "/platform";

  const { signIn } = usePlatformAuth().actions;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await signIn.run({ email, password });
    if (res.success) router.replace(target);
  };

  // A message with no field (wrong password, locked account) is shown under the form.
  const general =
    signIn.isFailed && !signIn.error?.details?.length ? signIn.message : null;

  return (
    <FormPanel
      title="Super Admin sign in"
      description="Use your platform owner account."
      formId="platform-login"
      onSubmit={submit}
      actions={
        <Button
          type="submit"
          form="platform-login"
          size="lg"
          disabled={signIn.isPending}
        >
          {signIn.isPending ? "Signing in…" : "Sign in"}
        </Button>
      }
      footer="Institution staff, students and parents sign in on their own institution's page."
    >
      <FormField name="email" label="Email" error={signIn.error}>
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
      <FormField name="password" label="Password" error={signIn.error}>
        {(control) => (
          <Input
            {...control}
            type="password"
            autoComplete="current-password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </FormField>
      <Link
        href="/platform/auth/forgot-password"
        className="text-[13px] text-primary hover:underline"
      >
        Forgot password?
      </Link>
      <FieldError>{general}</FieldError>
    </FormPanel>
  );
};

export default LoginForm;

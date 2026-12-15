"use client";

import { useState, type FormEvent } from "react";
import { useAdmins } from "@/components/context/admins-context";
import FormField from "@/components/shared/form-field";
import FormPanel from "@/components/shared/form-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CreateAdminResult } from "@/lib/platform-admins/types";

type AddAdminDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// "Add platform admin": name, email and an optional phone. The person gets an email to choose their own password.
const AddAdminDialog = ({ open, onOpenChange }: AddAdminDialogProps) => {
  const create = useAdmins().list.actions.create;
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [mailFailed, setMailFailed] = useState(false);

  const close = (next: boolean) => {
    if (!next) {
      create.reset();
      setMailFailed(false);
    }
    onOpenChange(next);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await create.run({ fullName, email, phone });
    if (!res.success) return;
    setFullName("");
    setEmail("");
    setPhone("");
    if ((res.data as CreateAdminResult).inviteSent === false)
      setMailFailed(true); // keep the dialog open with a note
    else close(false);
  };

  return (
    <FormPanel
      title="Add platform admin"
      description="They get an email with a link to choose their password."
      formId="add-platform-admin"
      onSubmit={submit}
      dialog={{ open, onOpenChange: close }}
      actions={
        mailFailed ? (
          <Button onClick={() => close(false)}>Done</Button>
        ) : (
          <>
            <Button variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="add-platform-admin"
              disabled={create.isPending}
            >
              {create.isPending ? "Adding..." : "Add admin"}
            </Button>
          </>
        )
      }
    >
      {mailFailed ? (
        <p className="text-sm">
          The admin was added, but the invite email could not be sent. Use
          &quot;Resend invite&quot; in the row menu to try again.
        </p>
      ) : (
        <>
          {create.isFailed && !create.error?.details?.length && (
            <p className="text-sm text-destructive">{create.message}</p>
          )}
          <FormField name="fullName" label="Full name" error={create.error}>
            {(c) => (
              <Input
                {...c}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            )}
          </FormField>
          <FormField name="email" label="Email" error={create.error}>
            {(c) => (
              <Input
                {...c}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </FormField>
          <FormField name="phone" label="Phone (optional)" error={create.error}>
            {(c) => (
              <Input
                {...c}
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            )}
          </FormField>
        </>
      )}
    </FormPanel>
  );
};

export default AddAdminDialog;

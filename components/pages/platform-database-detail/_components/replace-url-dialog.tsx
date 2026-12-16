"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useDatabases } from "@/components/context/databases-context";
import FormField from "@/components/shared/form-field";
import FormPanel from "@/components/shared/form-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type ReplaceUrlDialogProps = {
  tenantId: string;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
};

// "Replace database URL" (wireframe: Replace database URL). The institution already has a database, so Save
// first asks to confirm: the data is NOT moved to the new one.
const ReplaceUrlDialog = ({
  tenantId,
  name,
  open,
  onOpenChange,
  onDone,
}: ReplaceUrlDialogProps) => {
  const { replace, testConnection } = useDatabases();
  const [url, setUrl] = useState("");
  const [confirming, setConfirming] = useState(false);

  const close = (next: boolean) => {
    if (!next) {
      replace.reset();
      testConnection.reset();
      setUrl("");
      setConfirming(false);
    }
    onOpenChange(next);
  };
  const ask = (e: FormEvent) => {
    e.preventDefault();
    if (url.trim()) setConfirming(true);
  };
  const save = async () => {
    const res = await replace.run({ id: tenantId, body: { databaseUrl: url } });
    if (res.success) {
      close(false);
      onDone();
    } else setConfirming(false); // the reason shows under the field
  };

  const tested = testConnection.data;
  return (
    <>
      <FormPanel
        title="Replace database URL"
        description={name}
        formId="replace-database-url"
        onSubmit={ask}
        dialog={{ open, onOpenChange: close }}
        actions={
          <>
            <Button
              variant="outline"
              type="button"
              onClick={() => close(false)}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              type="button"
              disabled={!url.trim() || testConnection.isPending}
              onClick={() => testConnection.run(url)}
            >
              {testConnection.isPending ? "Testing..." : "Test connection"}
            </Button>
            <Button
              type="submit"
              form="replace-database-url"
              disabled={!url.trim() || replace.isPending}
            >
              Save and replace
            </Button>
          </>
        }
      >
        <div className="rounded-lg bg-muted px-3.5 py-2.5 text-[13px]">
          The saved URL is encrypted. It cannot be shown again, only replaced.
          Existing data is not moved.
        </div>
        <FormField
          name="databaseUrl"
          label="New database URL"
          error={replace.error}
          description="Encrypted as soon as you save."
        >
          {(c) => (
            <Input
              {...c}
              autoComplete="off"
              spellCheck={false}
              placeholder="postgresql://user:password@host:5432/database"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                testConnection.reset();
              }}
            />
          )}
        </FormField>
        {replace.isFailed && !replace.error?.details?.length && (
          <p className="text-sm text-destructive">{replace.message}</p>
        )}
        {tested && (
          <div
            className={`flex items-center gap-2 text-[13px] ${tested.connected ? "text-muted-foreground" : "text-destructive"}`}
          >
            {tested.connected ? (
              <CircleCheck className="size-4" />
            ) : (
              <TriangleAlert className="size-4" />
            )}
            {tested.connected ? "Connection works." : tested.message}
          </div>
        )}
      </FormPanel>

      <Dialog
        open={confirming}
        onOpenChange={(o) => !o && setConfirming(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace the database of {name}?</DialogTitle>
            <DialogDescription>
              This institution already has a database. The data in it is not
              moved: after the change the institution reads the new database,
              and if the data is not there it will look empty. The old database
              is left as it is.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Continue only if the new database already holds this
            institution&apos;s data. If the institution is in use, suspend it
            first.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={replace.isPending}
              onClick={save}
            >
              {replace.isPending ? "Replacing..." : "Yes, replace"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ReplaceUrlDialog;

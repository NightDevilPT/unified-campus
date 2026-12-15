"use client";

import { Eye, MoreHorizontal, Pause, Pencil, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTenants } from "@/components/context/tenants-context";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TenantStatus } from "@/lib/tenants/types";

type InstitutionActionsProps = {
  tenant: { id: string; name: string; status: TenantStatus };
  onDeleted?: () => void; // for example to leave the detail page
  onChanged?: () => void; // after a suspend or resume, for example to reload the detail page
  hideView?: boolean; // on the detail page: the user is already viewing it
};

const BASE = "/platform/institutions";

// The actions of one institution, the same in the list and on the detail page: View (not on the detail page), Edit (opens the setup forms: a draft
// continues where it stopped, a live one edits its details and modules), Suspend (active) or Resume (suspended), and Delete (which
// archives it, after a confirmation).
const InstitutionActions = ({
  tenant,
  onDeleted,
  onChanged,
  hideView,
}: InstitutionActionsProps) => {
  const { list, reload } = useTenants();
  const remove = list.actions.remove;
  const setStatus = list.actions.setStatus;
  const [confirming, setConfirming] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [reason, setReason] = useState("");
  const isDraft = tenant.status === "draft";
  const archived = tenant.status === "archived";

  const confirm = async () => {
    const res = await remove.run(tenant.id);
    if (res.success) {
      setConfirming(false);
      onDeleted?.();
    }
  };

  const closeSuspend = () => {
    setStatus.reset();
    setReason("");
    setSuspending(false);
  };
  const suspend = async () => {
    const res = await setStatus.run({
      id: tenant.id,
      body: { action: "suspend", reason },
    });
    if (res.success) {
      closeSuspend();
      reload(); // the cards above the list count suspended institutions
      onChanged?.();
    }
  };
  const resume = async () => {
    const res = await setStatus.run({
      id: tenant.id,
      body: { action: "resume" },
    });
    if (res.success) {
      setResuming(false);
      reload();
      onChanged?.();
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${tenant.name}`}
            />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40">
          {!hideView && (
            <DropdownMenuItem render={<Link href={`${BASE}/${tenant.id}`} />}>
              <Eye />
              View
            </DropdownMenuItem>
          )}
          {!archived && (
            <DropdownMenuItem
              render={<Link href={`${BASE}/${tenant.id}/setup`} />}
            >
              <Pencil />
              {isDraft ? "Edit (continue setup)" : "Edit"}
            </DropdownMenuItem>
          )}
          {tenant.status === "active" && (
            <DropdownMenuItem onClick={() => setSuspending(true)}>
              <Pause />
              Suspend
            </DropdownMenuItem>
          )}
          {tenant.status === "suspended" && (
            <DropdownMenuItem onClick={() => setResuming(true)}>
              <Play />
              Resume
            </DropdownMenuItem>
          )}
          {!archived && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setConfirming(true)}
              >
                <Trash2 />
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={suspending}
        onOpenChange={(open) => !open && closeSuspend()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspend {tenant.name}?</DialogTitle>
            <DialogDescription>
              Everyone at this institution is blocked until you resume it. Its
              data and settings are kept.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label="Reason"
            placeholder="Reason (for example: unpaid)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          {setStatus.isFailed && (
            <p className="text-[13px] text-destructive">
              {setStatus.error?.details?.[0]?.message ?? setStatus.message}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={closeSuspend}>
              Cancel
            </Button>
            <Button disabled={setStatus.isPending} onClick={suspend}>
              {setStatus.isPending ? "Suspending..." : "Suspend"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={resuming}
        onOpenChange={(open) => {
          if (!open) {
            setStatus.reset();
            setResuming(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resume {tenant.name}?</DialogTitle>
            <DialogDescription>
              The institution is unblocked again. Its subscription goes back to
              what its dates say.
            </DialogDescription>
          </DialogHeader>
          {setStatus.isFailed && (
            <p className="text-[13px] text-destructive">{setStatus.message}</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setResuming(false)}>
              Cancel
            </Button>
            <Button disabled={setStatus.isPending} onClick={resume}>
              {setStatus.isPending ? "Resuming..." : "Resume"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {tenant.name}?</DialogTitle>
            <DialogDescription>
              The institution is archived: it is blocked everywhere and leaves
              the active list. Its data and history are kept.
            </DialogDescription>
          </DialogHeader>
          {remove.isFailed && (
            <p className="text-[13px] text-destructive">{remove.message}</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={confirm}
            >
              {remove.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default InstitutionActions;

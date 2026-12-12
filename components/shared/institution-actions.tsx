"use client";

import { Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTenants } from "@/components/context/tenants-context";
import { Button } from "@/components/ui/button";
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
  hideView?: boolean; // on the detail page: the user is already viewing it
};

const BASE = "/platform/institutions";

// The actions of one institution, the same in the list and on the detail page: View (not on the detail page), Edit (opens the setup forms: a draft
// continues where it stopped, a live one edits its details and modules), and Delete (which archives it, after a confirmation).
const InstitutionActions = ({
  tenant,
  onDeleted,
  hideView,
}: InstitutionActionsProps) => {
  const { list } = useTenants();
  const remove = list.actions.remove;
  const [confirming, setConfirming] = useState(false);
  const isDraft = tenant.status === "draft";
  const archived = tenant.status === "archived";

  const confirm = async () => {
    const res = await remove.run(tenant.id);
    if (res.success) {
      setConfirming(false);
      onDeleted?.();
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

"use client";

import {
  KeyRound,
  MailPlus,
  MoreHorizontal,
  UserCheck,
  UserX,
} from "lucide-react";
import { useState } from "react";
import { useAdmins } from "@/components/context/admins-context";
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
import type { AdminChangeResult, AdminView } from "@/lib/platform-admins/types";
import type { AdminActionBody } from "@/lib/platform-admins/validation";

// The row menu of one platform admin. Disable asks first; the others run at once and show a short result.
const AdminActions = ({ admin }: { admin: AdminView }) => {
  const change = useAdmins().list.actions.change;
  const [disabling, setDisabling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (action: AdminActionBody["action"], done: string) => {
    const res = await change.run({ id: admin.id, body: { action } });
    if (!res.success) {
      setNotice(res.message);
      return false;
    }
    // A mail that could not be sent is said plainly, so the admin can try again.
    const mailFailed = (res.data as AdminChangeResult).emailed === false;
    setNotice(
      mailFailed ? "Saved, but the email could not be sent. Try again." : done,
    );
    return true;
  };

  const disable = async () => {
    if (await run("disable", `${admin.email} is disabled.`))
      setDisabling(false);
  };

  if (admin.isSelf) return null; // nothing to do on your own row

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${admin.fullName}`}
            />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {admin.status === "active" && (
            <DropdownMenuItem
              onClick={() =>
                run(
                  "reset_password",
                  `A reset link was sent to ${admin.email}.`,
                )
              }
            >
              <KeyRound />
              Reset password
            </DropdownMenuItem>
          )}
          {admin.status === "invited" && (
            <DropdownMenuItem
              onClick={() =>
                run(
                  "resend_invite",
                  `The invite was sent again to ${admin.email}.`,
                )
              }
            >
              <MailPlus />
              Resend invite
            </DropdownMenuItem>
          )}
          {admin.status === "disabled" ? (
            <DropdownMenuItem
              onClick={() => run("enable", `${admin.email} is enabled.`)}
            >
              <UserCheck />
              Enable
            </DropdownMenuItem>
          ) : (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setDisabling(true)}
              >
                <UserX />
                Disable
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={disabling}
        onOpenChange={(open) => !open && setDisabling(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Disable {admin.fullName}?</DialogTitle>
            <DialogDescription>
              They are signed out everywhere and cannot sign in until you enable
              them again.
            </DialogDescription>
          </DialogHeader>
          {change.isFailed && (
            <p className="text-[13px] text-destructive">{change.message}</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDisabling(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={change.isPending}
              onClick={disable}
            >
              {change.isPending ? "Disabling..." : "Disable"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!notice} onOpenChange={(open) => !open && setNotice(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{admin.fullName}</DialogTitle>
            <DialogDescription>{notice}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setNotice(null)}>OK</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AdminActions;

import Link from "next/link";
import { Lock } from "lucide-react";
import StatusPage from "@/components/shared/status-page";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SessionExpiredPage = () => (
  <StatusPage
    icon={<Lock />}
    code="SESSION ENDED"
    title="You were signed out"
    description="Your session ended for safety. Sign in again to continue where you were."
    actions={
      <Link
        href="/platform/auth/login"
        className={cn(buttonVariants({ size: "lg" }))}
      >
        Sign in
      </Link>
    }
  />
);

export default SessionExpiredPage;

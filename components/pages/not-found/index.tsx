"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Compass, Home } from "lucide-react";
import StatusPage from "@/components/shared/status-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type NotFoundPageProps = {
  homeHref?: string;
  homeLabel?: string;
  className?: string; // pass `min-h-0 flex-1` to fill the space inside the app layout
};

// The 404 page (wireframe G1). Every area uses it with its own way home.
const NotFoundPage = ({
  homeHref = "/",
  homeLabel = "Back to home",
  className,
}: NotFoundPageProps) => {
  const router = useRouter();
  return (
    <StatusPage
      className={className}
      icon={<Compass />}
      code="404"
      title="Page not found"
      description="The page you are looking for does not exist or has moved."
      actions={
        <>
          <Link href={homeHref} className={cn(buttonVariants({ size: "lg" }))}>
            <Home /> {homeLabel}
          </Link>
          <Button variant="outline" size="lg" onClick={() => router.back()}>
            <ArrowLeft /> Go back
          </Button>
        </>
      }
      footer="Error code: NOT_FOUND"
    />
  );
};

export default NotFoundPage;

"use client";

import { ExternalLink, FileX, Paperclip } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useBreadcrumbLabel } from "@/components/context/breadcrumb-context";
import PageHeader from "@/components/layout/page-header";
import InstitutionAvatar from "@/components/shared/institution-avatar";
import InstitutionStatusBadge from "@/components/shared/institution-status-badge";
import PaymentStatusBadge from "@/components/shared/payment-status-badge";
import { methodLabel } from "@/components/shared/record-payment-dialog";
import StatusPage from "@/components/shared/status-page";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { PaymentDetail } from "@/lib/payments/types";
import { api } from "@/lib/services/api/api.service";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/utils/currency";
import { formatDate, formatDateBy } from "@/utils/date";
import { capitalize } from "@/utils/text";

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-0.5 border-b py-3 last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="text-sm font-medium break-words">{children || "-"}</dd>
  </div>
);

const Body = ({ p }: { p: PaymentDetail }) => {
  useBreadcrumbLabel(`${formatMoney(p.amount, p.currency)} · ${p.tenant.name}`);
  const method = methodLabel(p.method);
  return (
    <>
      <PageHeader
        title="Payment details"
        description={`Payment from ${p.tenant.name}`}
        actions={
          <Link
            href={`/platform/institutions/${p.tenant.id}?tab=payments`}
            className={buttonVariants({ variant: "outline" })}
          >
            Manage on institution page
          </Link>
        }
      />
      <div className="grid items-start gap-5 px-5 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-muted-foreground">Amount</div>
                <div className="text-3xl font-bold tracking-tight">
                  {formatMoney(p.amount, p.currency)}
                </div>
              </div>
              <PaymentStatusBadge
                status={p.status}
                className="px-3 py-1 text-sm"
              />
            </div>
            {p.status === "void" && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
                <span className="font-semibold">Voided</span>
                {p.voidedAt ? ` on ${formatDate(p.voidedAt)}` : ""}
                {p.voidReason ? `: ${p.voidReason}` : ""}
              </div>
            )}
            <dl className="grid gap-x-8 sm:grid-cols-2">
              <Row label="Method">{method}</Row>
              <Row label="Reference">{p.referenceNo}</Row>
              <Row label="Paid on">{formatDate(p.paidOn)}</Row>
              <Row label="Covers">
                {`${formatDate(p.periodFrom)} to ${formatDate(p.periodTo)}`}
              </Row>
              <Row label="Recorded">
                {formatDateBy(p.recordedAt, p.recordedBy)}
              </Row>
              {p.verifiedAt && (
                <Row label="Verified">
                  {formatDateBy(p.verifiedAt, p.verifiedBy)}
                </Row>
              )}
            </dl>
            {p.notes && (
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <div className="text-xs text-muted-foreground">Notes</div>
                <p className="mt-0.5 text-sm whitespace-pre-wrap">{p.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Institution</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <InstitutionAvatar
                  type={p.tenant.institutionType}
                  alt={`${p.tenant.name} logo`}
                  className="size-12 rounded-xl after:rounded-xl"
                />
                <div className="min-w-0">
                  <div className="truncate font-semibold">{p.tenant.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    /tenant/{p.tenant.slug}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <InstitutionStatusBadge status={p.tenant.status} />
                <Badge variant="outline">
                  {capitalize(p.tenant.institutionType)}
                </Badge>
              </div>
              <Link
                href={`/platform/institutions/${p.tenant.id}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                View institution
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Proof</CardTitle>
            </CardHeader>
            <CardContent>
              {p.proof ? (
                <a
                  href={p.proof.url}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "w-full justify-start",
                  )}
                >
                  <Paperclip data-icon="inline-start" />
                  <span className="truncate">{p.proof.fileName}</span>
                  <ExternalLink data-icon="inline-end" className="ml-auto" />
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No proof was attached.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
};

// The page of one payment: its institution, the payment facts and the proof file (when there is one).
const PlatformPaymentDetailPage = ({ paymentId }: { paymentId: string }) => {
  const payment = useApi(
    (_: void, signal) =>
      api.get<PaymentDetail>(`/api/platform/payments/${paymentId}`, { signal }),
    { immediate: true },
  );

  if (payment.data) return <Body p={payment.data} />;
  if (payment.isFailed)
    return (
      <StatusPage
        className="min-h-0 flex-1"
        icon={<FileX />}
        code={payment.error?.code === "NOT_FOUND" ? "404" : "Error"}
        title={
          payment.error?.code === "NOT_FOUND"
            ? "Payment not found"
            : "Could not load the payment"
        }
        description={payment.message ?? "Please try again."}
        actions={
          <Link
            href="/platform/payments"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to payments
          </Link>
        }
      />
    );
  return (
    <div className="flex flex-col gap-4 px-5 py-6">
      <Skeleton className="h-10 w-60" />
      <Skeleton className="h-24" />
      <Skeleton className="h-48" />
    </div>
  );
};

export default PlatformPaymentDetailPage;

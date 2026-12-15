"use client";

import {
  Building2,
  CalendarCheck,
  CircleSlash,
  CreditCard,
  Database,
  GraduationCap,
  History,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import PageHeader from "@/components/layout/page-header";
import StatusPage from "@/components/shared/status-page";
import StatCard from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useApi } from "@/hooks/use-api";
import type { DashboardData } from "@/lib/dashboard/types";
import { api } from "@/lib/services/api/api.service";
import { formatMoney } from "@/utils/currency";
import { daysLeft, formatDate, relativeDay } from "@/utils/date";
import { formatBytes } from "@/utils/file";
import { capitalize } from "@/utils/text";

const NOT_MEASURED = "Not measured yet";

const Expiring = ({ data }: { data: DashboardData | null }) => (
  <Card className="min-w-0 flex-[2_1_420px]">
    <CardHeader>
      <CardTitle>Expiring soon</CardTitle>
    </CardHeader>
    <CardContent>
      {!data ? (
        <Skeleton className="h-32" />
      ) : data.expiring.length === 0 ? (
        <StatusPage
          className="min-h-60 p-0"
          icon={<CalendarCheck />}
          code="ALL CLEAR"
          title="Nothing expiring soon"
          description="No institution ends in the next 30 days."
          actions={null}
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Institution</TableHead>
              <TableHead>Valid until</TableHead>
              <TableHead>Days left</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.expiring.map((e) => {
              const left = daysLeft(e.validUntil);
              const label = e.isTrial ? "Trial" : capitalize(e.status);
              return (
                <TableRow key={e.tenantId}>
                  <TableCell>
                    <Link
                      href={`/platform/institutions/${e.tenantId}`}
                      className="font-semibold hover:underline"
                    >
                      {e.name}
                    </Link>
                  </TableCell>
                  <TableCell>{formatDate(e.validUntil)}</TableCell>
                  <TableCell>{left}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        e.status === "expired"
                          ? "destructive"
                          : e.isTrial
                            ? "outline"
                            : "default"
                      }
                    >
                      {label}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </CardContent>
  </Card>
);

const ICONS: Record<string, LucideIcon> = {
  payment: CreditCard,
  tenant: Building2,
};

const Activity = ({ data }: { data: DashboardData | null }) => (
  <Card className="min-w-0 flex-[1_1_300px]">
    <CardHeader>
      <CardTitle>Recent activity</CardTitle>
    </CardHeader>
    <CardContent className="flex flex-col">
      {!data ? (
        <Skeleton className="h-32" />
      ) : data.activity.length === 0 ? (
        <StatusPage
          className="min-h-60 p-0"
          icon={<History />}
          code="NOTHING YET"
          title="No activity yet"
          description="Institution and payment changes appear here."
          actions={null}
        />
      ) : (
        data.activity.map((a) => {
          const Icon = a.action.endsWith("suspended")
            ? CircleSlash
            : (ICONS[a.module] ?? Building2);
          return (
            <div
              key={a.id}
              className="flex items-center gap-2.5 border-t py-2.5 first:border-t-0"
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 text-sm">{a.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {relativeDay(a.at)}
              </span>
            </div>
          );
        })
      )}
    </CardContent>
  </Card>
);

// Health of the whole platform (wireframe B1). Counts only, never school records.
const PlatformDashboardPage = () => {
  const dashboard = useApi(
    (_: void, signal) =>
      api.get<DashboardData>("/api/platform/dashboard", { signal }),
    { immediate: true },
  );
  const d = dashboard.data;

  return (
    <>
      <PageHeader
        title="Platform dashboard"
        description="Health of the whole platform. Counts only, never school records."
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        {dashboard.isFailed && (
          <p className="text-sm text-destructive">
            {dashboard.message ?? "The dashboard could not be loaded."}
          </p>
        )}
        <div className="flex flex-wrap gap-4">
          <StatCard
            label="Active institutions"
            value={d?.institutions.active}
            note={d ? `Of ${d.institutions.total} total` : "Status Active"}
            icon={Building2}
          />
          <StatCard
            label="Collected this month"
            value={
              d &&
              formatMoney(
                d.payments.collectedThisMonth.amount,
                d.payments.collectedThisMonth.currency,
              )
            }
            note="Verified payments"
            icon={CreditCard}
          />
          <StatCard
            label="Expiring in 30 days"
            value={d?.summary.expiringSoon}
            note="Renewal needed"
            icon={TriangleAlert}
          />
          <StatCard
            label="Expired or suspended"
            value={d?.summary.paused}
            note="Service paused"
            icon={CircleSlash}
          />
        </div>
        <div className="flex flex-wrap gap-4">
          <StatCard
            label="Students (all institutions)"
            value={
              d && (d.usage ? d.usage.students.toLocaleString("en-IN") : "-")
            }
            note={
              d?.usage
                ? `${d.usage.measured} institutions measured`
                : NOT_MEASURED
            }
            icon={GraduationCap}
          />
          <StatCard
            label="Staff users"
            value={
              d && (d.usage ? d.usage.staffUsers.toLocaleString("en-IN") : "-")
            }
            note={d?.usage ? "Usage count" : NOT_MEASURED}
            icon={Users}
          />
          <StatCard
            label="Storage used"
            value={d && (d.usage ? formatBytes(d.usage.storageBytes) : "-")}
            note={d?.usage ? "Across all databases" : NOT_MEASURED}
            icon={Database}
          />
          <StatCard
            label="Payments to verify"
            value={d?.payments.pendingVerification}
            note="Entered, not checked"
            icon={CreditCard}
          />
        </div>
        <div className="flex flex-wrap items-start gap-4">
          <Expiring data={d ?? null} />
          <Activity data={d ?? null} />
        </div>
      </div>
    </>
  );
};

export default PlatformDashboardPage;

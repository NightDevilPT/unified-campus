"use client";

import { CircleCheck, Database, FileText, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useBreadcrumbLabel } from "@/components/context/breadcrumb-context";
import { useDatabases } from "@/components/context/databases-context";
import PageHeader from "@/components/layout/page-header";
import DbHealthBadge from "@/components/shared/db-health-badge";
import StatCard from "@/components/shared/stat-card";
import StatusPage from "@/components/shared/status-page";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DatabaseDetail } from "@/lib/databases/types";
import { formatDateTime } from "@/utils/date";
import { formatBytes } from "@/utils/file";
import ReplaceUrlDialog from "./_components/replace-url-dialog";

const Line = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-center justify-between gap-3 border-t py-3">
    <span className="text-muted-foreground">{label}</span>
    <span className="flex items-center gap-2 font-semibold">{children}</span>
  </div>
);

const MODE = {
  url: "Own database URL",
  shared: "Shared database",
  isolated: "Isolated server",
};

const Body = ({
  d,
  reloadAll,
}: {
  d: DatabaseDetail;
  reloadAll: () => void;
}) => {
  useBreadcrumbLabel(d.name);
  const { measure, detail } = useDatabases();
  const [replacing, setReplacing] = useState(false);
  const archived = d.status === "archived";
  const total = d.latest ? d.latest.dbBytes + d.latest.filesBytes : 0;
  const dbShare = total ? Math.round((d.latest!.dbBytes / total) * 100) : 0;

  const measureNow = async () => {
    const res = await measure.run(d.tenantId);
    if (res.success) void detail.run(d.tenantId);
    reloadAll();
  };

  return (
    <>
      <PageHeader
        title={d.name}
        description="Database configuration"
        actions={
          <Link
            href={`/platform/institutions/${d.tenantId}`}
            className={buttonVariants({ variant: "outline" })}
          >
            Open institution
          </Link>
        }
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        <div className="flex flex-wrap gap-4">
          <StatCard
            label="Status"
            value={
              d.health === "connected"
                ? "Connected"
                : d.health === "unreachable"
                  ? "Unreachable"
                  : "Not checked"
            }
            note={
              d.lastCheckedAt
                ? `Checked ${formatDateTime(d.lastCheckedAt)}`
                : "Never checked"
            }
            icon={CircleCheck}
          />
          <StatCard
            label="Database size"
            value={d.latest ? formatBytes(d.latest.dbBytes) : "-"}
            note={
              d.latest
                ? `Measured ${formatDateTime(d.latest.measuredAt)}`
                : "Not measured yet"
            }
            icon={Database}
          />
          <StatCard
            label="Files kept"
            value={d.latest ? formatBytes(d.latest.filesBytes) : "-"}
            note="Logo and payment proofs"
            icon={FileText}
          />
          <StatCard
            label="Migration"
            value={d.migrationVersion ? `Version ${d.migrationVersion}` : "-"}
            note={
              d.migrationVersion
                ? "Read from the database"
                : "Not available yet"
            }
            icon={RefreshCw}
          />
        </div>

        {d.lastError && d.health === "unreachable" && (
          <p className="text-sm text-destructive">
            Last check failed: {d.lastError}
          </p>
        )}

        <div className="flex flex-wrap items-start gap-4">
          <Card className="min-w-0 flex-[1_1_380px]">
            <CardContent>
              <div className="mb-3 text-base font-bold">Connection</div>
              <Line label="Host">{d.host ?? "-"}</Line>
              <Line label="Database URL">
                <span className="tracking-widest">••••••••••••</span>
                <Badge>Encrypted</Badge>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={archived}
                  onClick={() => setReplacing(true)}
                >
                  Replace
                </Button>
              </Line>
              <Line label="Health">
                <DbHealthBadge health={d.health} />
              </Line>
              <Line label="Mode">{MODE[d.mode]}</Line>
              <p className="border-t pt-2.5 text-xs text-muted-foreground">
                The URL cannot be viewed again, only replaced.
                {d.urlReplacedAt
                  ? ` Last replaced ${formatDateTime(d.urlReplacedAt)}.`
                  : ""}
              </p>
            </CardContent>
          </Card>

          <Card className="min-w-0 flex-[1_1_380px]">
            <CardContent>
              <div className="mb-3 flex items-center justify-between">
                <div className="text-base font-bold">Storage</div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={measure.isPending}
                  onClick={measureNow}
                >
                  <RefreshCw
                    data-icon="inline-start"
                    className={measure.isPending ? "animate-spin" : undefined}
                  />
                  {measure.isPending ? "Measuring..." : "Measure now"}
                </Button>
              </div>
              <div className="my-3 flex h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="bg-primary" style={{ width: `${dbShare}%` }} />
                <div
                  className="bg-muted-foreground/50"
                  style={{ width: `${total ? 100 - dbShare : 0}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-5 text-[13px] text-muted-foreground">
                <span>
                  Database {d.latest ? formatBytes(d.latest.dbBytes) : "-"}
                </span>
                <span>
                  Files {d.latest ? formatBytes(d.latest.filesBytes) : "-"}
                </span>
                <span>Total {d.latest ? formatBytes(total) : "-"}</span>
              </div>
              {measure.isFailed && (
                <p className="mt-3 text-sm text-destructive">
                  {measure.message}
                </p>
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                Measured by connecting with the saved URL. Each result is saved
                with its date.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent>
            <div className="mb-3 text-base font-bold">Storage history</div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Measured at</TableHead>
                  <TableHead>Database</TableHead>
                  <TableHead>Files</TableHead>
                  <TableHead>Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.history.length ? (
                  d.history.map((h) => (
                    <TableRow key={h.measuredAt}>
                      <TableCell>{formatDateTime(h.measuredAt)}</TableCell>
                      <TableCell>{formatBytes(h.dbBytes)}</TableCell>
                      <TableCell>{formatBytes(h.filesBytes)}</TableCell>
                      <TableCell>
                        {formatBytes(h.dbBytes + h.filesBytes)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      No measurement yet. Press Measure now.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <ReplaceUrlDialog
        tenantId={d.tenantId}
        name={d.name}
        open={replacing}
        onOpenChange={setReplacing}
        onDone={() => {
          void detail.run(d.tenantId);
          reloadAll();
        }}
      />
    </>
  );
};

// The database of one institution (wireframe: Institution detail, Database).
const PlatformDatabaseDetailPage = ({ tenantId }: { tenantId: string }) => {
  const { detail, reload } = useDatabases();
  const { run } = detail;
  useEffect(() => {
    void run(tenantId);
  }, [tenantId, run]);

  if (detail.isFailed)
    return (
      <StatusPage
        className="min-h-110"
        icon={<Database />}
        code="ERROR"
        title="The database could not be loaded"
        description={detail.message ?? "Try again in a moment."}
        actions={<Button onClick={() => run(tenantId)}>Try again</Button>}
      />
    );
  if (!detail.data || detail.data.tenantId !== tenantId)
    return <Skeleton className="m-5 h-96" />;
  return <Body d={detail.data} reloadAll={reload} />;
};

export default PlatformDatabaseDetailPage;

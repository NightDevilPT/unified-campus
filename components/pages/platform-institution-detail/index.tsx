"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useBreadcrumbLabel } from "@/components/context/breadcrumb-context";
import { useTenants } from "@/components/context/tenants-context";
import PageHeader from "@/components/layout/page-header";
import CheckItem from "@/components/shared/check-item";
import InstitutionActions from "@/components/shared/institution-actions";
import InstitutionAvatar from "@/components/shared/institution-avatar";
import InstitutionStatusBadge from "@/components/shared/institution-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ModulesStep from "@/components/shared/modules-step";
import DbHealthBadge from "@/components/shared/db-health-badge";
import PaymentsTab from "./_components/payments-tab";
import type { TenantOverview } from "@/lib/tenants/types";
import { daysLeft, formatDate, percentElapsed } from "@/utils/date";
import { capitalize } from "@/utils/text";

const LIST = "/platform/institutions";
const PAYMENT_HINT = {
  paid: "paid",
  pending: "payment waiting",
  unpaid: "no payment yet",
};

const Stat = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) => (
  <Card size="sm" className="min-w-0 flex-[1_1_200px]">
    <CardContent>
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div className="mt-1.5 text-2xl font-bold">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>
    </CardContent>
  </Card>
);

const Detail = ({ label, children }: { label: string; children: string }) => (
  <div className="min-w-36 flex-[1_1_150px]">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="mt-0.5 font-semibold">{children}</div>
  </div>
);

const Overview = ({ t }: { t: TenantOverview }) => {
  const router = useRouter();
  const { overview } = useTenants();
  useBreadcrumbLabel(t.name);
  const param = useSearchParams().get("tab");
  const live = t.status === "active" || t.status === "suspended";
  const tab =
    param === "payments" ||
    (live && (param === "modules" || param === "database"))
      ? param
      : "overview";
  const [round, setRound] = useState(0); // a new value remounts the modules form, so it shows what is stored
  const sub = t.subscription;
  const left = sub ? daysLeft(sub.validUntil) : null;
  const subscriptionLabel = sub
    ? sub.isTrial
      ? "Trial"
      : capitalize(sub.status)
    : "None";
  const connected = t.database?.health === "connected";

  return (
    <>
      <PageHeader
        title={t.name}
        description={`/tenant/${t.slug}`}
        // actions={
        //   <InstitutionActions
        //     hideView
        //     tenant={t}
        //     onDeleted={() => router.push(LIST)}
        //     onChanged={() => void overview.run(t.id)}
        //   />
        // }
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        <div className="flex flex-wrap items-center gap-3">
          <InstitutionAvatar
            type={t.institutionType}
            src={t.logoUrl}
            alt={`${t.name} logo`}
            className="size-14 rounded-xl after:rounded-xl"
          />
          <InstitutionStatusBadge status={t.status} />
          <Badge variant="outline">{capitalize(t.institutionType)}</Badge>
          {t.statusReason && t.status !== "active" && (
            <span className="text-[13px] text-muted-foreground">
              {t.statusReason}
            </span>
          )}
        </div>

        <Tabs defaultValue={tab}>
          <TabsList variant="line">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="payments">
              Subscription and payments
            </TabsTrigger>
            {live && <TabsTrigger value="modules">Modules</TabsTrigger>}
            {live && <TabsTrigger value="database">Database</TabsTrigger>}
          </TabsList>
          <TabsContent value="overview" className="flex flex-col gap-5 pt-4">
            <div className="flex flex-wrap items-start gap-4">
              <Stat
                label="Modules on"
                value={`${t.modulesEnabled} of ${t.modulesTotal}`}
                hint="Full access for Tenant Admins"
              />
              <Stat
                label="Subscription"
                value={subscriptionLabel}
                hint={
                  sub
                    ? `Until ${formatDate(sub.validUntil)}, ${PAYMENT_HINT[t.payment.state]}`
                    : "Not set yet"
                }
              />
              <Stat
                label="Validity"
                value={
                  left === null
                    ? "-"
                    : left >= 0
                      ? `${left} days left`
                      : "Ended"
                }
                hint={sub ? `From ${formatDate(sub.validFrom)}` : "Not set yet"}
              />
              <Stat
                label="Database"
                value={t.database ? capitalize(t.database.health) : "None"}
                hint={t.database?.host ?? "No database set"}
              />
            </div>

            <div className="flex flex-wrap items-start gap-4">
              <Card className="min-w-0 flex-[1_1_300px]">
                <CardContent className="flex flex-col gap-2">
                  <div className="mb-1 text-base font-bold">
                    Onboarding progress
                  </div>
                  <CheckItem done>Institution created</CheckItem>
                  <CheckItem done={connected}>Database connected</CheckItem>
                  <CheckItem done={t.modulesEnabled > 0}>Modules set</CheckItem>
                  <CheckItem done={t.status === "active"}>
                    Institution active
                  </CheckItem>
                </CardContent>
              </Card>

              <Card className="min-w-0 flex-[2_1_380px]">
                <CardContent className="flex flex-col gap-4">
                  <div className="text-base font-bold">Institution details</div>
                  <div className="flex flex-wrap gap-4">
                    <Detail label="Type">
                      {capitalize(t.institutionType)}
                    </Detail>
                    <Detail label="Slug">{t.slug}</Detail>
                    <Detail label="Created">{formatDate(t.createdAt)}</Detail>
                    <Detail label="Contact email">
                      {t.contactEmail ?? "-"}
                    </Detail>
                    <Detail label="Contact phone">
                      {t.contactPhone ?? "-"}
                    </Detail>
                    <Detail label="City">{t.city ?? "-"}</Detail>
                  </div>
                </CardContent>
              </Card>

              <Card className="min-w-0 flex-[1_1_260px]">
                <CardContent className="flex flex-col gap-2">
                  <div className="mb-1 text-base font-bold">Validity</div>
                  {sub ? (
                    <>
                      <div className="text-2xl font-bold">
                        {left! >= 0 ? `${left} days left` : "Ended"}
                      </div>
                      <Progress
                        value={percentElapsed(sub.validFrom, sub.validUntil)}
                      />
                      <div className="text-[13px] text-muted-foreground">
                        {left! >= 0
                          ? `Ends ${formatDate(sub.validUntil)}. Renew before this date to avoid a block.`
                          : `Ended ${formatDate(sub.validUntil)}.`}
                      </div>
                    </>
                  ) : (
                    <div className="text-[13px] text-muted-foreground">
                      The dates are set in step 2 of the setup.
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardContent className="flex flex-col">
                <div className="mb-2 text-base font-bold">Recent activity</div>
                {t.activity.length ? (
                  t.activity.map((a, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 border-t py-2.5"
                    >
                      <span>{a.message}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDate(a.at)}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-muted-foreground">Nothing yet.</div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="payments" className="pt-4">
            <PaymentsTab tenant={t} />
          </TabsContent>
          {live && (
            <TabsContent value="modules" className="pt-4">
              <ModulesStep
                key={`${t.id}-${round}`}
                draft={{ id: t.id }}
                editing
                onBack={() => setRound((r) => r + 1)}
                onSaved={() => void overview.run(t.id)} // refreshes the "Modules on" count
              />
            </TabsContent>
          )}
          {live && (
            <TabsContent value="database" className="pt-4">
              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="text-base font-bold">Database</div>
                    <div className="text-[13px] text-muted-foreground">
                      {t.database?.host ?? "No database set"}
                    </div>
                    {t.database && <DbHealthBadge health={t.database.health} />}
                  </div>
                  <Link
                    href={`/platform/databases/${t.id}`}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    Open database configuration
                  </Link>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </>
  );
};

// Detail page of one institution (wireframe B5, overview): status, validity, modules, details and
// the latest activity. The other tabs of the wireframe come with their own tasks.
const PlatformInstitutionDetailPage = ({ tenantId }: { tenantId: string }) => {
  const { overview } = useTenants();
  const { run } = overview;
  useEffect(() => {
    void run(tenantId);
  }, [tenantId, run]);

  if (overview.isFailed)
    return (
      <div className="px-5 py-6">
        <Card className="items-center gap-3 p-8 text-center">
          <p className="text-muted-foreground">
            {overview.message ?? "This institution could not be loaded."}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => run(tenantId)}>
              Try again
            </Button>
            <Link
              href={LIST}
              className={buttonVariants({ variant: "outline" })}
            >
              Back to institutions
            </Link>
          </div>
        </Card>
      </div>
    );
  if (!overview.data || overview.data.id !== tenantId)
    return (
      <div className="px-5 py-6">
        <Skeleton className="h-96" />
      </div>
    );
  return <Overview t={overview.data} />;
};

export default PlatformInstitutionDetailPage;

"use client";

import { useState } from "react";
import PageHeader from "@/components/layout/page-header";
import SearchInput from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { PermissionCatalog } from "@/lib/permissions/types";
import { api } from "@/lib/services/api/api.service";
import CatalogTable from "./_components/catalog-table";

const PlatformPermissionCatalogPage = () => {
  const catalog = useApi(
    (_: void, signal) =>
      api.get<PermissionCatalog>("/api/platform/permission-catalog", {
        signal,
      }),
    {
      immediate: true,
    },
  );
  const [search, setSearch] = useState("");

  const modules =
    catalog.data?.modules.filter((m) =>
      m.name.toLowerCase().includes(search.trim().toLowerCase()),
    ) ?? [];

  return (
    <>
      <PageHeader
        title="Permission catalog"
        description="Every module and its actions. Read from the platform, filled by each release. Read only."
      />
      <div className="flex flex-col gap-5 px-8 py-6">
        <p className="rounded-lg bg-muted px-3.5 py-2.5 text-[13px]">
          This list is written in code. Nobody adds or removes actions from the
          screen. To change it, a developer updates the code and releases. It
          decides which actions exist and the lowest level each one needs.
        </p>

        <Card className="gap-0 py-0">
          <CardHeader className="items-center border-b py-3.5">
            <CardTitle>Modules and actions by level</CardTitle>
            <CardAction>
              <SearchInput
                placeholder="Search modules"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </CardAction>
          </CardHeader>
          <CardContent className="overflow-x-auto px-0">
            {catalog.isPending && (
              <div className="flex flex-col gap-3 p-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            )}
            {catalog.isFailed && (
              <div className="flex flex-col items-center gap-3 p-8 text-center">
                <p className="text-muted-foreground">
                  {catalog.message ?? "The catalog could not be loaded."}
                </p>
                <Button variant="outline" onClick={() => catalog.run()}>
                  Try again
                </Button>
              </div>
            )}
            {catalog.data && modules.length > 0 && (
              <CatalogTable levels={catalog.data.levels} modules={modules} />
            )}
            {catalog.data && modules.length === 0 && (
              <p className="p-8 text-center text-muted-foreground">
                No module matches &ldquo;{search}&rdquo;.
              </p>
            )}
          </CardContent>
        </Card>

        <p className="text-[13px] text-muted-foreground">
          A module that Super Admin switches on gives the Tenant Admins every
          action above. They then give users only the actions they need.
        </p>
      </div>
    </>
  );
};

export default PlatformPermissionCatalogPage;

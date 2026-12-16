"use client";

import { CircleCheck, Database, RefreshCw, TriangleAlert } from "lucide-react";
import { useDatabases } from "@/components/context/databases-context";
import PageHeader from "@/components/layout/page-header";
import DataTable from "@/components/shared/data-table";
import SearchInput from "@/components/shared/search-input";
import StatCard from "@/components/shared/stat-card";
import StatusPage from "@/components/shared/status-page";
import { Button } from "@/components/ui/button";
import { useListSearch } from "@/hooks/use-api";
import databaseColumns from "./_components/database-columns";

const TABS = [
  { value: "", label: "All" },
  { value: "connected", label: "Connected" },
  { value: "unreachable", label: "Unreachable" },
  { value: "unknown", label: "Not checked" },
];

// Where each institution's data lives, its size and health (wireframe: Database configuration).
const PlatformDatabasesPage = () => {
  const { list, summary, reload } = useDatabases();
  const search = useListSearch(list);
  const measureAll = list.actions.measureAll;
  const cards = summary.data;
  const done = measureAll.data;

  const run = async () => {
    const res = await measureAll.run();
    if (res.success) reload();
  };

  return (
    <>
      <PageHeader
        title="Database configuration"
        description="Where each institution's data lives, its size and health."
        actions={
          <Button
            variant="outline"
            disabled={measureAll.isPending}
            onClick={run}
          >
            <RefreshCw
              data-icon="inline-start"
              className={measureAll.isPending ? "animate-spin" : undefined}
            />
            {measureAll.isPending ? "Measuring..." : "Measure all sizes"}
          </Button>
        }
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        <div className="flex flex-wrap gap-4">
          <StatCard
            label="Institutions"
            value={cards?.institutions}
            note="Each with its own URL"
            icon={Database}
          />
          <StatCard
            label="Connected"
            value={cards?.connected}
            note="Last check passed"
            icon={CircleCheck}
          />
          <StatCard
            label="Unreachable"
            value={cards?.unreachable}
            note="Needs attention"
            icon={TriangleAlert}
          />
          <StatCard
            label="Not checked yet"
            value={cards?.unknown}
            note="Use Measure all sizes"
            icon={RefreshCw}
          />
        </div>
        {(done || measureAll.isFailed) && (
          <p
            className={
              measureAll.isFailed
                ? "text-sm text-destructive"
                : "text-sm text-muted-foreground"
            }
          >
            {measureAll.isFailed
              ? measureAll.message
              : `Checked ${done?.checked} institutions: ${done?.connected} connected, ${done?.failed} could not be reached.`}
          </p>
        )}
        <DataTable
          source={list}
          columns={databaseColumns}
          rowKey={(d) => d.tenantId}
          noun="institutions"
          errorText="The databases could not be loaded."
          filters={TABS.map((tab) => (
            <Button
              key={tab.value}
              size="sm"
              className="rounded-full"
              variant={
                list.filters.health === tab.value ? "default" : "outline"
              }
              onClick={() => list.setFilters({ health: tab.value })}
            >
              {tab.label}
            </Button>
          ))}
          search={
            <SearchInput
              placeholder="Search institutions"
              value={search.text}
              onChange={(e) => search.setText(e.target.value)}
            />
          }
          empty={
            <StatusPage
              className="min-h-110 p-0"
              icon={<Database />}
              code={list.isFiltered ? "NO RESULTS" : "NOTHING YET"}
              title={
                list.isFiltered ? "No databases found" : "No institutions yet"
              }
              description={
                list.isFiltered
                  ? "Nothing matches your search or filters."
                  : "Each institution you add shows its database here."
              }
              actions={
                list.isFiltered ? (
                  <Button onClick={search.clear}>Clear filters</Button>
                ) : null
              }
            />
          }
        />
      </div>
    </>
  );
};

export default PlatformDatabasesPage;

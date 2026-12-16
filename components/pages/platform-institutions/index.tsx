"use client";

import { Plus, SearchX } from "lucide-react";
import Link from "next/link";
import { useTenants } from "@/components/context/tenants-context";
import PageHeader from "@/components/layout/page-header";
import DataTable from "@/components/shared/data-table";
import SearchInput from "@/components/shared/search-input";
import StatusPage from "@/components/shared/status-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { useListSearch } from "@/hooks/use-api";
import { cn } from "@/lib/utils";
import institutionColumns from "./_components/institution-columns";
import SummaryCards from "./_components/summary-cards";

const ADD_HREF = "/platform/institutions/new";
const TABS = [
  { value: "", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "archived", label: "Archived" },
];

const AddButton = ({ outline }: { outline?: boolean }) => (
  <Link
    href={ADD_HREF}
    className={cn(buttonVariants({ variant: outline ? "outline" : "default" }))}
  >
    <Plus data-icon="inline-start" />
    Add institution
  </Link>
);

const PlatformInstitutionsPage = () => {
  const { list, summary } = useTenants();

  const search = useListSearch(list);

  return (
    <>
      <PageHeader
        title="Institutions"
        description="Onboard and control schools and colleges."
        actions={<AddButton />}
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        <SummaryCards summary={summary.data} />

        <DataTable
          source={list}
          columns={institutionColumns}
          rowKey={(t) => t.id}
          noun="institutions"
          errorText="The institutions could not be loaded."
          filters={TABS.map((tab) => (
            <Button
              key={tab.value}
              size="sm"
              className="rounded-full"
              variant={
                list.filters.status === tab.value ? "default" : "outline"
              }
              onClick={() => list.setFilters({ status: tab.value })}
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
              icon={<SearchX />}
              code={list.isFiltered ? "NO RESULTS" : "NOTHING YET"}
              title={
                list.isFiltered
                  ? "No institutions found"
                  : "No institutions yet"
              }
              description={
                list.isFiltered
                  ? "Nothing matches your search or filters. Clear them to see everything."
                  : "Add your first school or college to get started."
              }
              actions={
                list.isFiltered ? (
                  <>
                    <Button onClick={search.clear}>Clear filters</Button>
                    <AddButton outline />
                  </>
                ) : (
                  <AddButton />
                )
              }
            />
          }
        />
      </div>
    </>
  );
};

export default PlatformInstitutionsPage;

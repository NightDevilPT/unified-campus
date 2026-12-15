"use client";

import { Plus, SearchX } from "lucide-react";
import { useEffect, useState } from "react";
import { useAdmins } from "@/components/context/admins-context";
import PageHeader from "@/components/layout/page-header";
import DataTable from "@/components/shared/data-table";
import SearchInput from "@/components/shared/search-input";
import StatusPage from "@/components/shared/status-page";
import { Button } from "@/components/ui/button";
import adminColumns from "./_components/admin-columns";
import AddAdminDialog from "./_components/add-admin-dialog";

const TABS = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "invited", label: "Invited" },
  { value: "disabled", label: "Disabled" },
];

// People who sign in to this portal (wireframe: Platform admins).
const PlatformAdminsPage = () => {
  const { list } = useAdmins();
  const [text, setText] = useState(list.filters.search);
  const [adding, setAdding] = useState(false);

  // Search the server 300 ms after the last key, not on every key.
  const { setFilters } = list;
  useEffect(() => {
    if (text.trim() === list.filters.search) return;
    const timer = setTimeout(() => setFilters({ search: text.trim() }), 300);
    return () => clearTimeout(timer);
  }, [text, list.filters.search, setFilters]);

  const clearFilters = () => {
    setText("");
    list.resetFilters();
  };

  return (
    <>
      <PageHeader
        title="Platform admins"
        description="People who sign in to this Super Admin portal. Add as many as you need."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus data-icon="inline-start" />
            Add platform admin
          </Button>
        }
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        <DataTable
          source={list}
          columns={adminColumns}
          rowKey={(a) => a.id}
          noun="admins"
          errorText="The platform admins could not be loaded."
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
              placeholder="Search platform admins"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          }
          empty={
            <StatusPage
              className="min-h-110 p-0"
              icon={<SearchX />}
              code={list.isFiltered ? "NO RESULTS" : "NOTHING YET"}
              title={list.isFiltered ? "No admins found" : "No platform admins"}
              description={
                list.isFiltered
                  ? "Nothing matches your search or filters. Clear them to see everyone."
                  : "Add the first platform admin."
              }
              actions={
                list.isFiltered ? (
                  <Button onClick={clearFilters}>Clear filters</Button>
                ) : null
              }
            />
          }
        />
        <p className="text-xs text-muted-foreground">
          Row actions: disable and reset password. At least one active platform
          admin must always exist.
        </p>
      </div>
      <AddAdminDialog open={adding} onOpenChange={setAdding} />
    </>
  );
};

export default PlatformAdminsPage;

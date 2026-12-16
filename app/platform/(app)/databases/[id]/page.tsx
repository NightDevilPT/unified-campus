import PlatformDatabaseDetailPage from "@/components/pages/platform-database-detail";

// This page reads a dynamic URL param, so it is allowed to block on navigation.
export const instant = false;

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <PlatformDatabaseDetailPage tenantId={id} />;
};

export default Page;

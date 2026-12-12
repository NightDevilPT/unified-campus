import PlatformInstitutionDetailPage from "@/components/pages/platform-institution-detail";

// This page reads a dynamic URL param, so it is allowed to block on navigation.
export const instant = false;

// The detail page of one institution.
const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <PlatformInstitutionDetailPage tenantId={id} />;
};

export default Page;

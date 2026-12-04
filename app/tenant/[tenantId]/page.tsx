// This page reads a dynamic URL param, so it is allowed to block on navigation.
export const instant = false;

const TenantPage = async ({ params }: { params: Promise<{ tenantId: string }> }) => {
  const { tenantId } = await params;
  return <div>Tenant Page {tenantId}</div>;
};

export default TenantPage;

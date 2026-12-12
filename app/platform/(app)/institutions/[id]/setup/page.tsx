import PlatformInstitutionSetupPage from "@/components/pages/platform-institution-setup";

// This page reads a dynamic URL param, so it is allowed to block on navigation.
export const instant = false;

// Opens a draft institution where the user stopped (wizard_step) with the saved data in the form.
const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <PlatformInstitutionSetupPage tenantId={id} />;
};

export default Page;

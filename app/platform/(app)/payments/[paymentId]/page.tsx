import PlatformPaymentDetailPage from "@/components/pages/platform-payment-detail";

// This page reads a dynamic URL param, so it is allowed to block on navigation.
export const instant = false;

const Page = async ({ params }: { params: Promise<{ paymentId: string }> }) => {
  const { paymentId } = await params;
  return <PlatformPaymentDetailPage paymentId={paymentId} />;
};

export default Page;

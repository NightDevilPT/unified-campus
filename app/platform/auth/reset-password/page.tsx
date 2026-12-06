import { Suspense } from "react";
import PlatformResetPasswordPage from "@/components/pages/platform-reset-password";

// The page reads `?token=` in the browser, so it sits in a Suspense boundary.
const Page = () => (
  <Suspense>
    <PlatformResetPasswordPage />
  </Suspense>
);

export default Page;

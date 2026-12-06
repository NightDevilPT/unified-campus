import { Suspense } from "react";
import LoginForm from "./_components/login-form";

// The form reads `?next=` in the browser, so it sits in a Suspense boundary.
const PlatformLoginPage = () => (
  <Suspense>
    <LoginForm />
  </Suspense>
);

export default PlatformLoginPage;

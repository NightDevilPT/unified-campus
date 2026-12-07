import NotFoundPage from "@/components/pages/not-found";

// Shown inside the sidebar layout for a platform URL that has no page.
const NotFound = () => (
  <NotFoundPage
    homeHref="/platform"
    homeLabel="Back to dashboard"
    className="min-h-0 flex-1"
  />
);

export default NotFound;

"use client";

import { createContext, useContext, useEffect } from "react";

// The last crumb of the top bar for a page below a menu item (for example the institution name under
// "Institutions"). `AppLayout` owns the state and provides the setter; a page calls
// `useBreadcrumbLabel(name)`. The label is removed again when the page closes.
export const BreadcrumbContext = createContext<(label: string | null) => void>(
  () => {},
);

export const useBreadcrumbLabel = (label: string | null | undefined) => {
  const set = useContext(BreadcrumbContext);
  useEffect(() => {
    set(label ?? null);
    return () => set(null);
  }, [label, set]);
};

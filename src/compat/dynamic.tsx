import React, { lazy, Suspense } from "react";
export default function dynamic(loader: () => Promise<any>, options: { loading?: () => React.ReactNode } = {}) {
  const Component = lazy(loader);
  return function DynamicComponent(props: Record<string, unknown>) {
    return <Suspense fallback={options.loading?.() ?? null}><Component {...props} /></Suspense>;
  };
}

import { useRouter } from "next/router";
import { useEffect, useMemo } from "react";
import type { ComponentType } from "react";

import { useAuth } from "../hooks/useAuth";

export function withProtectedPage<P>(PageComponent: ComponentType<P>) {
  function ProtectedPage(props: P) {
    const router = useRouter();
    const { isAuthenticated, isLoading } = useAuth();
    const loginDestination = useMemo(() => {
      return router.asPath && router.asPath !== "/login"
        ? { pathname: "/login", query: { next: router.asPath } }
        : { pathname: "/login" };
    }, [router.asPath]);

    useEffect(() => {
      if (!isLoading && !isAuthenticated) {
        void router.replace(loginDestination);
      }
    }, [isAuthenticated, isLoading, loginDestination, router]);

    if (isLoading) {
      return <p className="muted">Checking authentication…</p>;
    }

    if (!isAuthenticated) {
      return (
        <div className="card">
          <h1>Login required</h1>
          <p className="muted">Please log in to access this page.</p>
          <button type="button" onClick={() => void router.push(loginDestination)}>
            Go to login
          </button>
        </div>
      );
    }

    return <PageComponent {...props} />;
  }

  ProtectedPage.displayName = `withProtectedPage(${PageComponent.displayName || PageComponent.name || "Component"})`;

  return ProtectedPage;
}


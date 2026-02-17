import type { AppProps } from "next/app";
import type { ReactElement, ReactNode } from "react";
import { useRouter } from "next/router";

import "../styles/globals.css";
import { Layout } from "../components/Layout";
import PlumberLayout from "../components/plumbers/PlumberLayout";
import { AuthProvider } from "../hooks/useAuth";

type NextPageWithLayout = AppProps["Component"] & {
  getLayout?: (page: ReactElement) => ReactNode;
};

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

export default function MyApp({ Component, pageProps }: AppPropsWithLayout) {
  const router = useRouter();

  const defaultGetLayout = (page: ReactElement) => {
    // Never wrap plumber routes in the legacy SMB Layout.
    if (router.pathname.startsWith("/plumbers/app")) {
      return <PlumberLayout>{page}</PlumberLayout>;
    }
    if (router.pathname.startsWith("/plumbers")) {
      return page;
    }
    return <Layout>{page}</Layout>;
  };

  const getLayout = Component.getLayout ?? defaultGetLayout;
  return (
    <AuthProvider>
      {getLayout(<Component {...pageProps} />)}
    </AuthProvider>
  );
}


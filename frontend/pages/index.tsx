import type { ReactElement } from "react";
import Head from "next/head";

import PlumberLandingPage from "../components/landing/PlumberLandingPage";
import { BRAND_NAME, BRAND_TAGLINE } from "../lib/brand";

export default function Home() {
  const title = `${BRAND_NAME} | AI Call Intake for Plumbers`;

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={BRAND_TAGLINE} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={BRAND_TAGLINE} />
        <meta property="og:site_name" content={BRAND_NAME} />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={BRAND_TAGLINE} />
      </Head>
      <PlumberLandingPage />
    </>
  );
}

Home.getLayout = (page: ReactElement) => page;


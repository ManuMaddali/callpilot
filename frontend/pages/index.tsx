import type { ReactElement } from "react";

import PlumberLandingPage from "../components/landing/PlumberLandingPage";

export default function Home() {
  return <PlumberLandingPage />;
}

Home.getLayout = (page: ReactElement) => page;


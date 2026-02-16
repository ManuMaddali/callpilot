import type { ReactElement } from "react";
import PlumberLandingPage from "../../components/landing/PlumberLandingPage";

export default function PlumbersLandingPage() {
  return <PlumberLandingPage />;
}

PlumbersLandingPage.getLayout = (page: ReactElement) => page;

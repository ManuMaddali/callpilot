import type { GetServerSideProps } from "next";

export const getServerSideProps: GetServerSideProps = async () => {
  return {
    redirect: {
      destination: "/plumbers#how-it-works",
      permanent: false,
    },
  };
};

export default function HowItWorksPage() {
  return null;
}

import type { GetServerSideProps } from "next";

export const getServerSideProps: GetServerSideProps = async () => {
  return {
    redirect: {
      destination: "/plumbers#faq",
      permanent: false,
    },
  };
};

export default function FaqPage() {
  return null;
}

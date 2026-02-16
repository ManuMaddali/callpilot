import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
});

export const metadata: Metadata = {
  title: "Plumber AI - Never Miss a Plumbing Call Again",
  description:
    "AI-powered phone receptionist that answers every plumbing call 24/7, books jobs automatically, and captures complete intake. Start your free trial today.",
  openGraph: {
    title: "Plumber AI - Never Miss a Plumbing Call Again",
    description:
      "AI-powered phone receptionist that answers every plumbing call 24/7, books jobs automatically, and captures complete intake.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#1a9e8f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}

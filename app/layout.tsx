import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { BrandingBootstrapScript } from "@/components/branding/branding-bootstrap-script";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FloPilot.io — Print Shop Management Software",
  description:
    "Run your decorated apparel or print shop from quote to delivery. Orders, production scheduling, machine stations, customer portal, and team permissions in one platform.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-48.png", type: "image/png", sizes: "48x48" },
    ],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  keywords: [
    "print shop software",
    "screen printing management",
    "embroidery shop software",
    "production scheduling",
    "decorated apparel",
    "customer portal",
  ],
  openGraph: {
    title: "FloPilot.io — Print Shop Management",
    description:
      "Orders, production, stations, and customer collaboration for decorated apparel shops.",
    type: "website",
    siteName: "FloPilot.io",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} h-full scroll-smooth`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full h-full flex flex-col antialiased bg-background"
        suppressHydrationWarning
      >
        <BrandingBootstrapScript />
        <AppProviders>{children}</AppProviders>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

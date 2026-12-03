import type { Metadata, Viewport } from "next";
import { Bubblegum_Sans, Geist, Geist_Mono, Josefin_Sans } from "next/font/google";
import "./globals.css";
import Topbar from "../components/Topbar";
import Footer from "../components/Footer";
import ToastProvider from "../components/ToastProvider";
import TrafficTracker from "../components/TrafficTracker";
import Chatbot from "../components/Chatbot";
import {
  DEFAULT_OG_IMAGE,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "../lib/seo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const bubblegumSans = Bubblegum_Sans({
  variable: "--font-bubblegum-sans",
  weight: "400",
  subsets: ["latin"],
});

const josefinSans = Josefin_Sans({
  variable: "--font-josefin-sans",
  weight: "400",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#014c24",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | Nigerian States Budget & Fiscal Data`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [
    { name: "Nigeria Governors' Forum (NGF)", url: SITE_URL },
    { name: "Opemipo Alomaja" },
  ],
  creator: "Nigeria Governors' Forum (NGF)",
  publisher: "Nigeria Governors' Forum (NGF)",
  keywords: [
    "NGF",
    "Nigeria Governors Forum",
    "PFM",
    "Public Finance Database",
    "Nigerian States Budget",
    "State Expenditure Nigeria",
    "IGR Nigeria",
    "Subnational Fiscal Data",
    "Budget Performance Nigeria",
    "Public Financial Management",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} | Nigerian States Budget & Fiscal Data`,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Nigeria Governors' Forum Public Finance Database",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | Nigerian States Budget & Fiscal Data`,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Nigeria Governors' Forum (NGF)",
      url: SITE_URL,
      logo: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-NG",
    },
    {
      "@type": "Dataset",
      "@id": `${SITE_URL}/#dataset`,
      name: "Nigeria Subnational Public Finance & Budget Dataset",
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      creator: { "@id": `${SITE_URL}/#organization` },
      spatialCoverage: "Nigeria",
      isAccessibleForFree: true,
      keywords: [
        "Nigeria state budgets",
        "actual expenditure",
        "internally generated revenue",
        "public financial management",
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`
    ${geistSans.variable}
    ${geistMono.variable}
    ${bubblegumSans.variable}
    ${josefinSans.variable}
  `}
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <Topbar />
        <TrafficTracker />
        <main className="font-geistMono min-h-screen">{children}</main>
        <Chatbot />
        <Footer />
        <ToastProvider />
      </body>
    </html>
  );
}

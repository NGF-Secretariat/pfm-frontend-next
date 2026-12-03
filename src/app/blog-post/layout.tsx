import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Public Finance Blog & Fiscal Insights",
  description:
    "Read research articles, fiscal commentary, and updates on Nigerian state budgets, IGR, debt, and public financial management from the Nigeria Governors' Forum.",
  alternates: {
    canonical: "/blog-post/",
  },
};

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

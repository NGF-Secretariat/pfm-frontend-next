import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Submissions",
  robots: { index: false, follow: false },
};

export default function SubmissionsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

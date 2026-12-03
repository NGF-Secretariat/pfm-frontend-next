import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Reach out to the Nigeria Governors' Forum (NGF) Public Finance Database team for fiscal data inquiries, technical support, or collaboration.",
  alternates: {
    canonical: "/contact-us/",
  },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

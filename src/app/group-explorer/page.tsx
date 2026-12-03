import type { Metadata } from "next";
import { Suspense } from "react";
import GroupExplorer from "../../modules/group-explorer";

export const metadata: Metadata = {
  title: "Group Explorer — Compare Nigerian States Budgets & Revenue",
  description:
    "Compare actual revenue, IGR, approved budgets, and expenditure across multiple Nigerian states side-by-side and export tables to Excel.",
  alternates: {
    canonical: "/group-explorer/",
  },
};

export default function GroupExplorerPage() {
  return (
    <Suspense fallback={null}>
      <GroupExplorer />
    </Suspense>
  );
}

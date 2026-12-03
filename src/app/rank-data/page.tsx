import type { Metadata } from "next";
import { Suspense } from "react";
import GroupExplorer from "../../modules/group-explorer";

export const metadata: Metadata = {
  title: "Rank Data — Top Nigerian States by Revenue & Expenditure",
  description:
    "Rank Nigerian states by actual expenditure, budgeted expenditure, revenue, and fiscal performance indicators across fiscal years.",
  alternates: {
    canonical: "/rank-data/",
  },
};

export default function RankDataPage() {
  return (
    <Suspense fallback={null}>
      <GroupExplorer isRank={true} />
    </Suspense>
  );
}

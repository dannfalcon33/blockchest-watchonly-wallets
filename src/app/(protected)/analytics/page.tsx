import type { Metadata } from "next";
import { AnalyticsView } from "@/features/analytics/AnalyticsView";
import { requireMasterSession } from "@/lib/auth/guards";
import { getPortfolioOverview } from "@/services/portfolio/portfolio.service";

export const metadata: Metadata = {
  title: "Analytics",
};

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const session = await requireMasterSession();
  const overview = await getPortfolioOverview(session.userId);
  return <AnalyticsView initialOverview={overview} />;
}

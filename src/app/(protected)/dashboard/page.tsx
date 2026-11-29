import type { Metadata } from "next";
import { DashboardView } from "@/features/portfolio/DashboardView";
import { requireMasterSession } from "@/lib/auth/guards";
import { getPortfolioOverview } from "@/services/portfolio/portfolio.service";

export const metadata: Metadata = {
  title: "Overview",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireMasterSession();
  const initialOverview = await getPortfolioOverview(session.userId);
  return <DashboardView initialOverview={initialOverview} />;
}

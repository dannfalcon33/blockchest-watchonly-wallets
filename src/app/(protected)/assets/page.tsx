import type { Metadata } from "next";
import { AssetsView } from "@/features/assets/AssetsView";
import { requireMasterSession } from "@/lib/auth/guards";
import { getPortfolioOverview } from "@/services/portfolio/portfolio.service";

export const metadata: Metadata = {
  title: "Assets",
};

export const dynamic = "force-dynamic";

export default async function AssetsPage() {
  const session = await requireMasterSession();
  const overview = await getPortfolioOverview(session.userId);
  return <AssetsView initialOverview={overview} />;
}

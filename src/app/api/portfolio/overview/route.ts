import { NextResponse } from "next/server";
import { requireApiMasterSession } from "@/lib/auth/guards";
import { getPortfolioOverview } from "@/services/portfolio/portfolio.service";

export async function GET() {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  const overview = await getPortfolioOverview(session.userId);
  return NextResponse.json(overview, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

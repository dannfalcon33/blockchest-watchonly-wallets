import { NextResponse } from "next/server";
import { SyncTrigger } from "@/generated/prisma/client";
import { requireApiMasterSession } from "@/lib/auth/guards";
import { getPortfolioOverview } from "@/services/portfolio/portfolio.service";
import { runPortfolioSync } from "@/services/sync/sync.service";

export async function POST() {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  try {
    const sync = await runPortfolioSync({
      userId: session.userId,
      trigger: SyncTrigger.MANUAL,
      force: true,
      bypassBlockchainCache: true,
    });

    if (sync.skipped && sync.reason === "sync_in_progress") {
      return NextResponse.json(
        { error: "A portfolio sync is already running.", sync },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    const overview = await getPortfolioOverview(session.userId);
    return NextResponse.json(
      { sync, overview },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Portfolio sync failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

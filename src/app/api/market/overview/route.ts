import { NextResponse, type NextRequest } from "next/server";
import { requireApiMasterSession } from "@/lib/auth/guards";
import { getSharedMarketDataService } from "@/services/market/market-data.service";

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "true";
  const marketService = getSharedMarketDataService();
  const result = await marketService.getCoreMarketOverview({ forceRefresh });

  const serializedQuotes = result.quotes.map((q) => ({
    ...q,
    quotedAt: q.quotedAt ? q.quotedAt.toISOString() : null,
  }));

  return NextResponse.json(
    {
      quotes: serializedQuotes,
      provider: result.provider,
      hasStaleData: result.hasStaleData,
      ...(result.error ? { error: result.error } : {}),
      checkedAt: result.checkedAt,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

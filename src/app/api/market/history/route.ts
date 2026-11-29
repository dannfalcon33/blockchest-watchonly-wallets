import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireApiMasterSession } from "@/lib/auth/guards";
import { getSharedMarketDataService } from "@/services/market/market-data.service";

const querySchema = z.object({
  asset: z.enum(["BTC", "ETH", "SOL", "BNB"]).default("BTC"),
  days: z.coerce
    .number()
    .int()
    .refine((v) => [1, 7, 30, 90, 365].includes(v), {
      message: "days must be one of 1, 7, 30, 90, 365",
    })
    .default(7),
});

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  const parsed = querySchema.safeParse({
    asset: request.nextUrl.searchParams.get("asset") ?? undefined,
    days: request.nextUrl.searchParams.get("days") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid query parameters." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const marketService = getSharedMarketDataService();
    const history = await marketService.getHistoricalPrices(parsed.data.asset, parsed.data.days);
    return NextResponse.json(history, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Historical series unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

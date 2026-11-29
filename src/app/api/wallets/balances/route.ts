import { NextResponse, type NextRequest } from "next/server";
import { requireApiMasterSession } from "@/lib/auth/guards";
import { createDefaultBlockchainRegistry } from "@/services/blockchain/registry";
import { getUserWalletById, listUserWallets } from "@/services/wallets/wallet.service";

export async function GET(request: NextRequest) {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  const { searchParams } = request.nextUrl;
  const bypassCache = searchParams.get("refresh") === "true";
  const singleWalletId = searchParams.get("walletId");

  const targetWallets = singleWalletId
    ? (() => getUserWalletById(session.userId, singleWalletId).then((w) => (w ? [w] : [])))()
    : listUserWallets(session.userId, { includeArchived: false });

  const wallets = await targetWallets;

  if (singleWalletId && wallets.length === 0) {
    return NextResponse.json(
      { error: "Wallet not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const registry = createDefaultBlockchainRegistry();
  const results = await registry.fetchManyWalletBalances(
    wallets.map((w) => ({
      id: w.id,
      network: w.network,
      address: w.address,
      normalizedAddress: w.normalizedAddress,
    })),
    { bypassCache },
  );

  const serialized = results.map((item) => ({
    ...item,
    fetchedAt: item.fetchedAt.toISOString(),
    assets: item.assets.map((asset) => ({
      ...asset,
      fetchedAt: asset.fetchedAt.toISOString(),
    })),
  }));

  const succeeded = results.filter((r) => r.status === "ok").length;
  const failed = results.length - succeeded;

  return NextResponse.json(
    {
      wallets: serialized,
      summary: {
        totalWallets: results.length,
        succeeded,
        failed,
        fetchedAt: new Date().toISOString(),
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

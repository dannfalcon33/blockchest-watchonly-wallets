import { NextResponse, type NextRequest } from "next/server";
import { requireApiMasterSession } from "@/lib/auth/guards";
import {
  createWalletSchema,
  networkCodeSchema,
  walletCategorySchema,
} from "@/lib/validators/wallet";
import {
  WalletServiceError,
  createUserWallet,
  listUserWallets,
} from "@/services/wallets/wallet.service";

export async function GET(request: NextRequest) {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  const { searchParams } = request.nextUrl;
  const includeArchived = searchParams.get("includeArchived") === "true";

  const networkParam = searchParams.get("network");
  const networkParsed = networkParam ? networkCodeSchema.safeParse(networkParam) : null;
  if (networkParsed && !networkParsed.success) {
    return NextResponse.json(
      { error: "Invalid network filter." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const categoryParam = searchParams.get("category");
  const categoryParsed = categoryParam ? walletCategorySchema.safeParse(categoryParam) : null;
  if (categoryParsed && !categoryParsed.success) {
    return NextResponse.json(
      { error: "Invalid category filter." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const wallets = await listUserWallets(session.userId, {
    includeArchived,
    network: networkParsed?.data,
    category: categoryParsed?.data,
  });

  return NextResponse.json(
    { wallets },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = createWalletSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "Invalid wallet payload.",
        field: firstIssue?.path[0] ?? null,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const wallet = await createUserWallet(session.userId, parsed.data);
    return NextResponse.json(
      { wallet },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof WalletServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw err;
  }
}

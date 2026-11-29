import { NextResponse, type NextRequest } from "next/server";
import { requireApiMasterSession } from "@/lib/auth/guards";
import { updateWalletSchema } from "@/lib/validators/wallet";
import {
  WalletServiceError,
  deleteUserWallet,
  getUserWalletById,
  updateUserWallet,
} from "@/services/wallets/wallet.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  const { id } = await context.params;
  const wallet = await getUserWalletById(session.userId, id);
  if (!wallet) {
    return NextResponse.json(
      { error: "Wallet not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { wallet },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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

  const parsed = updateWalletSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await context.params;
  try {
    const wallet = await updateUserWallet(session.userId, id, parsed.data);
    return NextResponse.json(
      { wallet },
      { status: 200, headers: { "Cache-Control": "no-store" } },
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

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  const { id } = await context.params;
  try {
    await deleteUserWallet(session.userId, id);
    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } },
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

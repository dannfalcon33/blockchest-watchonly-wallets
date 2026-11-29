import "server-only";
import type { NetworkCode, WalletCategory } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { validateWalletAddress } from "@/lib/validators/wallet-address";
import type { CreateWalletInput, UpdateWalletInput } from "@/lib/validators/wallet";
import type { WalletRecord } from "@/types/wallet";

export class WalletServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code:
      | "INVALID_ADDRESS"
      | "NETWORK_NOT_FOUND"
      | "DUPLICATE_WALLET"
      | "DUPLICATE_ARCHIVED_WALLET"
      | "WALLET_NOT_FOUND"
      | "HAS_HISTORICAL_SNAPSHOTS",
  ) {
    super(message);
    this.name = "WalletServiceError";
  }
}

const WALLET_SELECT = {
  id: true,
  label: true,
  address: true,
  normalizedAddress: true,
  category: true,
  notes: true,
  isActive: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  network: {
    select: {
      code: true,
      name: true,
    },
  },
  _count: {
    select: {
      balanceSnapshots: true,
    },
  },
} as const;

type SelectedWalletRow = {
  id: string;
  label: string;
  address: string;
  normalizedAddress: string;
  category: WalletCategory;
  notes: string | null;
  isActive: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  network: {
    code: NetworkCode;
    name: string;
  };
  _count: {
    balanceSnapshots: number;
  };
};

function toWalletRecord(row: SelectedWalletRow): WalletRecord {
  return {
    id: row.id,
    label: row.label,
    network: row.network.code,
    networkName: row.network.name,
    address: row.address,
    normalizedAddress: row.normalizedAddress,
    category: row.category,
    notes: row.notes,
    isActive: row.isActive,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    snapshotsCount: row._count.balanceSnapshots,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listUserWallets(
  userId: string,
  options?: {
    includeArchived?: boolean;
    network?: NetworkCode;
    category?: WalletCategory;
  },
): Promise<WalletRecord[]> {
  const rows = await prisma.wallet.findMany({
    where: {
      userId,
      ...(options?.includeArchived ? {} : { archivedAt: null }),
      ...(options?.network ? { network: { code: options.network } } : {}),
      ...(options?.category ? { category: options.category } : {}),
    },
    select: WALLET_SELECT,
    orderBy: [{ archivedAt: "asc" }, { createdAt: "desc" }],
  });

  return rows.map(toWalletRecord);
}

export async function getUserWalletById(
  userId: string,
  walletId: string,
): Promise<WalletRecord | null> {
  const row = await prisma.wallet.findFirst({
    where: { id: walletId, userId },
    select: WALLET_SELECT,
  });

  return row ? toWalletRecord(row) : null;
}

export async function createUserWallet(
  userId: string,
  input: CreateWalletInput,
): Promise<WalletRecord> {
  const validation = validateWalletAddress(input.network, input.address);
  if (!validation.valid || !validation.normalizedAddress || !validation.displayAddress) {
    throw new WalletServiceError(
      validation.error ?? "Invalid public wallet address.",
      400,
      "INVALID_ADDRESS",
    );
  }

  const network = await prisma.network.findUnique({
    where: { code: input.network },
    select: { id: true, isActive: true },
  });

  if (!network || !network.isActive) {
    throw new WalletServiceError("Selected blockchain network is unavailable.", 400, "NETWORK_NOT_FOUND");
  }

  const existing = await prisma.wallet.findUnique({
    where: {
      userId_networkId_normalizedAddress: {
        userId,
        networkId: network.id,
        normalizedAddress: validation.normalizedAddress,
      },
    },
    select: { id: true, archivedAt: true, label: true },
  });

  if (existing) {
    if (existing.archivedAt) {
      throw new WalletServiceError(
        `This address already exists in your archived wallets ("${existing.label}"). Restore it from the Archived tab to preserve history.`,
        409,
        "DUPLICATE_ARCHIVED_WALLET",
      );
    }

    throw new WalletServiceError(
      `This public address is already registered on ${input.network} ("${existing.label}").`,
      409,
      "DUPLICATE_WALLET",
    );
  }

  const created = await prisma.wallet.create({
    data: {
      userId,
      networkId: network.id,
      label: input.label,
      address: validation.displayAddress,
      normalizedAddress: validation.normalizedAddress,
      category: input.category,
      notes: input.notes ?? null,
      isActive: true,
    },
    select: WALLET_SELECT,
  });

  return toWalletRecord(created);
}

export async function updateUserWallet(
  userId: string,
  walletId: string,
  input: UpdateWalletInput,
): Promise<WalletRecord> {
  const existing = await prisma.wallet.findFirst({
    where: { id: walletId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new WalletServiceError("Wallet not found.", 404, "WALLET_NOT_FOUND");
  }

  const updated = await prisma.wallet.update({
    where: { id: existing.id },
    data: {
      ...(input.label !== undefined ? { label: input.label } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.archived !== undefined
        ? {
            archivedAt: input.archived ? new Date() : null,
            isActive: !input.archived,
          }
        : {}),
    },
    select: WALLET_SELECT,
  });

  return toWalletRecord(updated);
}

/**
 * Deletes a wallet ONLY when it belongs to `userId` and has zero persisted balance snapshots.
 * If historical snapshots exist, refuses hard deletion so history is never destroyed accidentally.
 */
export async function deleteUserWallet(userId: string, walletId: string): Promise<void> {
  const existing = await prisma.wallet.findFirst({
    where: { id: walletId, userId },
    select: {
      id: true,
      _count: {
        select: { balanceSnapshots: true },
      },
    },
  });

  if (!existing) {
    throw new WalletServiceError("Wallet not found.", 404, "WALLET_NOT_FOUND");
  }

  if (existing._count.balanceSnapshots > 0) {
    throw new WalletServiceError(
      "Cannot permanently delete a wallet with persisted balance history. Archive it instead to preserve historical snapshots.",
      409,
      "HAS_HISTORICAL_SNAPSHOTS",
    );
  }

  await prisma.wallet.delete({
    where: { id: existing.id },
  });
}

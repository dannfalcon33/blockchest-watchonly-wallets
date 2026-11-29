import type { Metadata } from "next";
import { WalletsView } from "@/features/wallets/WalletsView";
import { requireMasterSession } from "@/lib/auth/guards";
import { listUserWallets } from "@/services/wallets/wallet.service";

export const metadata: Metadata = {
  title: "Wallets",
};

export const dynamic = "force-dynamic";

export default async function WalletsPage() {
  const session = await requireMasterSession();
  const wallets = await listUserWallets(session.userId, { includeArchived: true });

  return <WalletsView initialWallets={wallets} />;
}

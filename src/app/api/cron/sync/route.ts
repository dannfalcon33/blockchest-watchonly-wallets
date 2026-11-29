import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { SyncTrigger } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { runPortfolioSync } from "@/services/sync/sync.service";

function isValidCronAuthorization(request: NextRequest): boolean {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret || expectedSecret.length < 16) {
    return false;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return false;
  }

  const provided = authHeader.slice("Bearer ".length).trim();
  const expectedBuf = Buffer.from(expectedSecret, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

async function handleScheduledSync(request: NextRequest) {
  if (!isValidCronAuthorization(request)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const master = await prisma.user.findUnique({
    where: { singletonKey: "MASTER" },
    select: { id: true },
  });

  if (!master) {
    return NextResponse.json(
      { ok: true, skipped: true, reason: "master_not_initialized" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const sync = await runPortfolioSync({
      userId: master.id,
      trigger: SyncTrigger.SCHEDULED,
      force: false,
      bypassBlockchainCache: true,
    });

    return NextResponse.json(
      { ok: true, sync },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Scheduled sync failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function GET(request: NextRequest) {
  return handleScheduledSync(request);
}

export async function POST(request: NextRequest) {
  return handleScheduledSync(request);
}

import { env } from "@/lib/env";
import { json, route, unauthorized } from "@/lib/http";
import { expirePendingOrders } from "@/lib/orders";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/cron/expire-orders — marks unpaid orders older than 24 hours as failed.
 * Run by Vercel Cron (see vercel.json), which sends `Authorization: Bearer $CRON_SECRET`.
 */
export const GET = route(async (req) => {
  const secret = env.cronSecret();
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw unauthorized("Invalid cron secret.");
  const expired = await expirePendingOrders(24);
  return json({ expired });
});

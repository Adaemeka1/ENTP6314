import { getSignedInUser, json, notConfigured, readJson, safeError } from "@/lib/api";
import { payRepairLabor, type RepairPayout } from "@/lib/repairPay";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Retries a repair payout that failed: 90% of the labor beyond the $80 diagnostic credit
// (the parts are NemaGo's). It also finishes repairs that were paid up front under the
// earlier flow. Can never pay twice. (Marking a new repair finished is the database
// function mark_repair_complete; the mechanic is then paid when the driver pays.)
export async function POST(request: Request) {
  const stripe = getStripe();
  const admin = createAdminClient();
  if (!stripe || !admin) return notConfigured();

  const { user } = await getSignedInUser();
  if (!user) return json({ error: "not_signed_in" }, 401);

  const body = await readJson(request);
  if (!body || typeof body.requestId !== "string") return json({ error: "invalid_input" }, 400);
  const requestId = body.requestId;

  const { data, error } = await admin.rpc("admin_begin_repair_completion", {
    p_request_id: requestId,
    p_mechanic_id: user.id,
  });
  if (error) return json({ error: safeError(error.message) }, 409);

  const payout = (data as { payout: RepairPayout | null }).payout;
  if (!payout) return json({ ok: true, payout_status: "paid_out" });

  const paid = await payRepairLabor(stripe, admin, requestId, payout);
  return paid ? json({ ok: true, payout_status: "paid_out" }) : json({ error: "payout_failed" }, 502);
}

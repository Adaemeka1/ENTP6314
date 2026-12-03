import { getSignedInUser, json } from "@/lib/api";
import { purgeClosedIssuePhotos } from "@/lib/photoCleanup";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Any signed-in person's screen can ask us to delete the photos of closed jobs (the driver's
// screen does this when a job ends). It takes no input and only ever deletes photos whose
// job is already closed, so it cannot be used to remove anything else.
export async function POST() {
  const { user } = await getSignedInUser();
  if (!user) return json({ error: "not_signed_in" }, 401);
  const admin = createAdminClient();
  if (!admin) return json({ ok: true, deleted: 0 });
  return json({ ok: true, deleted: await purgeClosedIssuePhotos(admin) });
}

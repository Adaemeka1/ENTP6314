import { json } from "@/lib/api";
import { purgeClosedIssuePhotos } from "@/lib/photoCleanup";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The daily safety net (see vercel.json): deletes any issue photo whose job has closed but
// that wasn't removed at the time. It takes no input and only deletes photos of jobs that
// are already closed, so it is harmless if someone else calls it.
export async function GET() {
  const admin = createAdminClient();
  if (!admin) return json({ ok: true, deleted: 0 });
  return json({ ok: true, deleted: await purgeClosedIssuePhotos(admin) });
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { ISSUE_PHOTO_BUCKET } from "@/lib/issuePhotoConst";

// Deletes the issue photos of jobs that have closed (completed or cancelled), so a photo
// never outlives its job. The database lists them (admin_photos_to_delete), Storage
// removes the files, then the database records that they are gone.
//
// Safe to call any time and as often as you like. It never throws: a problem here must
// never break a payment or a job. If anything fails, the daily clean-up catches it later.
// Returns how many photos were deleted.
export async function purgeClosedIssuePhotos(admin: SupabaseClient): Promise<number> {
  try {
    const { data, error } = await admin.rpc("admin_photos_to_delete", { p_limit: 50 });
    // If issue-photos.sql hasn't been run yet there is simply nothing to clean.
    if (error || !Array.isArray(data) || data.length === 0) return 0;
    const paths = data.filter((p): p is string => typeof p === "string");

    const removed = await admin.storage.from(ISSUE_PHOTO_BUCKET).remove(paths);
    if (removed.error) {
      console.error("photo clean-up: could not delete files", removed.error.message);
      return 0;
    }
    await admin.rpc("admin_photos_mark_deleted", { p_paths: paths });
    return paths.length;
  } catch (error) {
    console.error("photo clean-up failed", error);
    return 0;
  }
}

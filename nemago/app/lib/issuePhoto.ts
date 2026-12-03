import { createClient } from "@/lib/supabase/client";
import { ISSUE_PHOTO_BUCKET, ISSUE_PHOTO_MAX_EDGE, issuePhotoPath } from "@/lib/issuePhotoConst";
import { friendlyError } from "@/lib/dispatch";

// Re-saves the chosen picture as a plain, smaller JPEG. Drawing it onto a canvas drops
// everything attached to the original file, including any GPS location tag, so the
// uploaded picture carries nothing but the pixels.
export async function toCleanJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, ISSUE_PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no_canvas");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob) throw new Error("no_jpeg");
  return blob;
}

// Uploads the driver's photo for a saved booking and records their consent. If the second
// step fails, the uploaded file is removed again so nothing is left behind.
export async function uploadIssuePhoto(requestId: string, file: File): Promise<{ ok: boolean; message: string }> {
  const failed = { ok: false, message: "We couldn’t upload your photo." };
  let jpeg: Blob;
  try {
    jpeg = await toCleanJpeg(file);
  } catch {
    return { ok: false, message: "We couldn’t read that photo. Please choose a JPG or PNG picture." };
  }
  const supabase = createClient();
  const path = issuePhotoPath(requestId);
  const { error: uploadError } = await supabase.storage
    .from(ISSUE_PHOTO_BUCKET)
    .upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
  // "Already exists" means an earlier try got this far: carry on and record it.
  if (uploadError && !/exists|duplicate/i.test(uploadError.message)) return failed;

  const { error } = await supabase.rpc("attach_issue_photo", { p_request_id: requestId, p_consent: true });
  if (error && error.message !== "photo_exists") {
    await supabase.storage.from(ISSUE_PHOTO_BUCKET).remove([path]);
    return { ok: false, message: friendlyError(error.message) };
  }
  return { ok: true, message: "" };
}

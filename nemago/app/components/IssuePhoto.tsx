"use client";

import { useEffect, useState } from "react";
import { ISSUE_PHOTO_BUCKET, issuePhotoPath } from "@/lib/issuePhotoConst";
import { createClient } from "@/lib/supabase/client";

// The photo the driver added when they booked, shown to the technician (on the job request
// and on the job they accepted). Tap it to enlarge. The photo is private: the technician's
// own sign-in is checked by the database, and the link below stops working after 10 minutes.
// Shows nothing if the driver didn't add a photo, if the job has closed (the photo is deleted
// then), or if issue-photos.sql hasn't been run yet.
export function IssuePhoto({ requestId }: { requestId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase.from("job_photos").select("request_id").eq("request_id", requestId).maybeSingle();
      if (!data || !alive) return;
      const { data: signed } = await supabase.storage.from(ISSUE_PHOTO_BUCKET).createSignedUrl(issuePhotoPath(requestId), 600);
      if (alive && signed?.signedUrl) setUrl(signed.signedUrl);
    })();
    return () => {
      alive = false;
    };
  }, [requestId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!url) return null;

  return (
    <div className="issue-photo">
      <p className="rate-label">Photo from the car owner</p>
      <button type="button" className="issue-photo-thumb" onClick={() => setOpen(true)} aria-label="Enlarge the car owner’s photo of the problem">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="The car owner’s photo of the problem" />
        <span className="issue-photo-hint">Tap to enlarge</span>
      </button>
      {open && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="The car owner’s photo of the problem" onClick={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="The car owner’s photo of the problem, enlarged" />
          <button type="button" className="btn btn-primary lightbox-close" onClick={() => setOpen(false)} autoFocus>
            Close
          </button>
        </div>
      )}
    </div>
  );
}

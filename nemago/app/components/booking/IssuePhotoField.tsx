"use client";

import { useRef, useState } from "react";
import { PhotoDropZone } from "@/components/PhotoDropZone";
import { uploadIssuePhoto } from "@/lib/issuePhoto";
import { ISSUE_PHOTO_CONSENT } from "@/lib/issuePhotoConst";
import { sampleIssuePhoto } from "@/lib/samplePhoto";

// The driver's optional issue photo on a booking screen. It is only uploaded after they tick
// the consent box, and only once the booking has been saved (so it can be tied to the job).
export function useIssuePhoto() {
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  // A booking that was saved but whose photo didn't upload yet: retry without booking again.
  const pending = useRef<{ requestId: string; url: string } | null>(null);

  function changeFile(next: File | null) {
    setFile(next);
    if (!next) setConsent(false);
  }

  return {
    file,
    consent,
    setConsent,
    changeFile,
    pending,
    // Message to show if they chose a photo but haven't agreed, otherwise "".
    problem: file && !consent ? "Tick the box to agree to NemaGo storing your photo, or remove the photo." : "",
    upload: (requestId: string) => (file ? uploadIssuePhoto(requestId, file) : Promise.resolve({ ok: true, message: "" })),
  };
}

export type IssuePhotoState = ReturnType<typeof useIssuePhoto>;

export function IssuePhotoField({ state }: { state: IssuePhotoState }) {
  const [sample, setSample] = useState<File | null>(null);

  async function useSample() {
    try {
      setSample(await sampleIssuePhoto());
    } catch {
      // This browser can't draw it: the driver can still choose their own photo.
    }
  }

  return (
    <div className="issue-photo-field">
      <p className="muted small">
        A photo helps your technician see the problem before they arrive (optional).
      </p>
      <PhotoDropZone
        onFile={state.changeFile}
        sample={sample}
        note="Optional. If you add a photo and agree below, it is uploaded when you pay. Only technicians who can see your job can view it, and it is deleted when your job closes."
      />
      <button type="button" className="btn btn-google" onClick={useSample}>
        Use Sample Car Issue Photo
      </button>
      <label className="consent-row">
        <input type="checkbox" checked={state.consent} onChange={(e) => state.setConsent(e.target.checked)} />
        <span>{ISSUE_PHOTO_CONSENT}</span>
      </label>
    </div>
  );
}

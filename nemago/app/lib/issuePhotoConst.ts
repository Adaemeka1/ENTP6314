// Pure constants for the driver's issue photo (safe for the browser and the server).
export const ISSUE_PHOTO_BUCKET = "issue-photos";
export const ISSUE_PHOTO_NAME = "issue.jpg";
export const ISSUE_PHOTO_MAX_EDGE = 1600; // pixels, longest side

export const ISSUE_PHOTO_CONSENT =
  "I agree that NemaGo may store this photo so the technician can see the problem before they arrive. " +
  "It is only shown to technicians who can see my job, and it is deleted automatically when my job closes.";

// Where a job's photo lives in the private bucket.
export function issuePhotoPath(requestId: string) {
  return `${requestId}/${ISSUE_PHOTO_NAME}`;
}

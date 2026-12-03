// The technician's parts-order progress, for the "Parts Ready for Pickup" card.
//
// DEMO: NemaGo has no store connection yet, so the order moves through its steps on a timer
// from the moment the technician accepts. Staff can still set the real status, store and order
// number in the parts_orders table; when they do, those win. The card labels the demo parts
// ("Demo order") so they are never mistaken for a real store order.

import { hashOf } from "./tracking";

export type PartsPhase = "received" | "processing" | "ready";

export const DEMO_PROCESSING_SECONDS = 6; // order received -> being processed
export const DEMO_READY_SECONDS = 18; // -> processed and ready for pickup
// Hidden ?demo=fast switch: the same steps, counted from when the card appears.
export const FAST_PROCESSING_SECONDS = 2;
export const FAST_READY_SECONDS = 5;

export const PARTS_STEPS: { phase: PartsPhase; label: string }[] = [
  { phase: "received", label: "Order received" },
  { phase: "processing", label: "Being processed" },
  { phase: "ready", label: "Ready for pickup" },
];

// Which step the order is on. realStatus is what staff set in the database; anything past
// "preparing" means the order really is ready.
export function partsPhase(options: {
  realStatus: string;
  acceptedAtMs: number | null;
  nowMs: number;
  fastSinceMs: number | null; // set when ?demo=fast is in the address
}): PartsPhase {
  if (options.realStatus === "ready" || options.realStatus === "picked_up") return "ready";
  const fast = options.fastSinceMs !== null;
  const since = fast ? options.fastSinceMs : options.acceptedAtMs;
  // No accept time yet (should not happen on an accepted job): treat as just received.
  if (since === null) return "received";
  const seconds = Math.max(0, (options.nowMs - since) / 1000);
  if (seconds >= (fast ? FAST_READY_SECONDS : DEMO_READY_SECONDS)) return "ready";
  if (seconds >= (fast ? FAST_PROCESSING_SECONDS : DEMO_PROCESSING_SECONDS)) return "processing";
  return "received";
}

// Made-up store names (clearly demo data), picked the same way every time for a job.
const DEMO_STORES = [
  "Lone Star Commercial Auto Parts",
  "DFW Fleet & Truck Parts",
  "Metroplex Commercial Parts Supply",
];

export function demoStoreName(requestId: string) {
  return DEMO_STORES[hashOf(requestId) % DEMO_STORES.length];
}

// A 4-digit Order Pickup PIN (1000 to 9999). Demo: worked out from the job id so the technician
// sees the same PIN every time they open the job. A real store connection would issue real ones.
export function demoPickupPin(requestId: string) {
  return String(1000 + (hashOf("pin:" + requestId) % 9000));
}

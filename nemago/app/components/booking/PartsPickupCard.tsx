"use client";

import { useEffect, useState } from "react";
import { partsOrderOf, type DispatchRequest } from "@/lib/dispatch";
import { PARTS_STEPS, demoPickupPin, demoStoreName, partsPhase } from "@/lib/partsStatus";
import { useNow } from "@/lib/useDispatchFeed";

// "Parts Ready for Pickup": shown to the technician once the driver has paid. NemaGo buys the
// parts at a commercial store ahead of time, so the technician pays $0.
//
// The status moves by itself: Order received -> Being processed -> Processed & Ready for
// Pickup. When it is ready the card shows the store, a 4-digit Order Pickup PIN and a reminder
// to bring a government photo ID. DEMO: until NemaGo has a real store connection, the steps run
// on a timer from when the job was accepted and the store and PIN are samples. The card says so.
// If staff enter the real store name and order number in parts_orders, those are shown instead
// (the PIN stays a demo PIN).
export function PartsPickupCard({ request }: { request: DispatchRequest }) {
  const order = partsOrderOf(request);
  const now = useNow();
  // ?demo=fast plays the steps in a few seconds, counted from when the card appears.
  const [fastSince, setFastSince] = useState<number | null>(null);
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get("demo") === "fast") setFastSince(Date.now());
    } catch {
      // Normal speed.
    }
  }, []);

  if (!order || order.status === "cancelled") return null;

  const phase = partsPhase({
    realStatus: order.status,
    acceptedAtMs: request.accepted_at ? new Date(request.accepted_at).getTime() : null,
    nowMs: now,
    fastSinceMs: fastSince,
  });
  const ready = phase === "ready";
  const realStore = Boolean(order.store_name);
  const stepIndex = PARTS_STEPS.findIndex((s) => s.phase === phase);

  return (
    <div className="parts-card" aria-live="polite">
      <div className="parts-head">
        <strong>{ready ? "Parts Ready for Pickup" : "Parts order in progress"}</strong>
        <span className={ready ? "badge badge-success" : "badge"}>
          {order.status === "picked_up" ? "Picked up" : ready ? "Processed & Ready for Pickup" : phase === "processing" ? "Being processed" : "Order received"}
        </span>
      </div>

      <ol className="parts-steps" aria-label="Parts order progress">
        {PARTS_STEPS.map((step, i) => (
          <li key={step.phase} className={i < stepIndex ? "parts-step parts-step-done" : i === stepIndex ? (ready ? "parts-step parts-step-done" : "parts-step parts-step-now") : "parts-step"}>
            {step.label}
          </li>
        ))}
      </ol>

      {ready ? (
        <>
          <p className="small">
            <strong>Store:</strong> {realStore ? order.store_name : demoStoreName(request.id)}
            {order.store_address && (
              <>
                <br />
                <strong>Address:</strong> {order.store_address}
              </>
            )}
            {order.order_number && (
              <>
                <br />
                <strong>Order number:</strong> {order.order_number}
              </>
            )}
          </p>
          <div className="pickup-pin">
            <span className="pickup-pin-label">Order Pickup PIN</span>
            <span className="pickup-pin-code" aria-label={"PIN " + demoPickupPin(request.id).split("").join(" ")}>
              {demoPickupPin(request.id)}
            </span>
          </div>
          <p className="id-reminder">
            <strong>Government Photo ID Required at Counter.</strong> Bring your ID and give the PIN to pick up the parts.
          </p>
          {!realStore && (
            <p className="match-demo-note">
              <span className="badge badge-demo">Demo order</span> The store and PIN are samples until NemaGo is connected to a
              real parts store.
            </p>
          )}
        </>
      ) : (
        <p className="small muted">
          NemaGo is ordering your parts. This updates by itself, and the store and pickup PIN appear here when the order is ready.
        </p>
      )}
      <p className="small">Pre-paid by NemaGo. You pay $0 at the counter and never wait for a reimbursement.</p>
    </div>
  );
}

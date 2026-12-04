"use client";

// Scenes 4 and 5: car owner on the left, technician on the right. The cards are the
// real components where they work without a database; the others copy their markup.

import { useEffect, useRef, useState } from "react";
import { PartsPickupCard } from "@/components/booking/PartsPickupCard";
import { DigitalReceipt } from "@/components/DigitalReceipt";
import { RepairProgress, RepairQuoteGate } from "@/components/repair/RepairQuoteGate";
import { RepairQuoteForm } from "@/components/repair/RepairQuoteForm";
import { SafetyCheck } from "@/components/SafetyCheck";
import { TrackingMap } from "@/components/tracking/TrackingMap";
import { Screen, byText, field, q, setValue, tick, typed, type Focus } from "@/components/demo/Screen";
import { AppBar, Phone } from "@/components/demo/StorefrontScenes";
import { DEMO_ROUTES } from "@/lib/demoRoutes";
import type { DispatchRequest } from "@/lib/dispatch";
import { formatCents } from "@/lib/fees";
import { addDays, formatRepairWhen, repairMath, todayInDallas } from "@/lib/repair";
import { REVIEW_TAGS, TIP_NOTE, TIP_PRESETS_CENTS } from "@/lib/review";
import { trackingState } from "@/lib/tracking";
import type { RepairQuote } from "@/lib/useRepairQuote";

const ETA_MINUTES = 14;
const TRIP_SPEED = 40; // the 14 minute drive plays in about 21 seconds
const ROUTE = DEMO_ROUTES[0].points;

// ---- Made-up job for the walkthrough ----
function sampleJob(over: Partial<DispatchRequest> = {}): DispatchRequest {
  return {
    id: "demo-job",
    problem: "Puddle under the engine and steam",
    area: "Frisco",
    status: "accepted",
    created_at: "2026-01-01T00:00:00Z",
    opened_at: null,
    accepted_at: null,
    arrived_at: null,
    diagnosis: "Cracked upper coolant hose",
    diagnosed_at: null,
    eta_minutes: ETA_MINUTES,
    mechanic_first_name: "Rosa",
    price_cents: 11500,
    platform_fee_cents: 4300,
    payout_status: "paid_out",
    refund_status: "none",
    booking_type: "diagnosis",
    service_id: null,
    vehicle_year: 2021,
    vehicle_make: "Ford",
    vehicle_model: "F-150",
    vehicle_tier: 2,
    dispatch_contacts: null,
    job_transactions: {
      dispatch_fee_cents: 3500,
      parts_total_cents: 0,
      labor_and_diag_total_cents: 8000,
      mechanic_payout_cents: 7200,
    },
    parts_orders: { status: "preparing", store_name: null, store_address: null, order_number: null },
    ...over,
  };
}

function sampleQuote(status: RepairQuote["status"]): RepairQuote {
  const math = repairMath(12000, 20000);
  return {
    request_id: "demo-job",
    issue_summary: "Upper coolant hose is cracked",
    repair_description: "Replace the hose and clamps, refill and test the coolant.",
    photo_id: "under_hood",
    parts_cents: math.partsCents,
    labor_cents: math.laborCents,
    credit_cents: math.creditCents,
    net_due_cents: math.netDueCents,
    mechanic_payout_cents: math.mechanicPayoutCents,
    nemago_labor_cut_cents: math.nemagoLaborCutCents,
    repair_date: addDays(todayInDallas(), 1),
    window_start: "10:00",
    window_end: "12:00",
    status,
    payout_status: status === "completed" ? "paid_out" : "none",
  };
}

const nothing = async () => {};

function IssuePhotoView({ url }: { url: string }) {
  return (
    <div className="issue-photo">
      <p className="rate-label">Photo from the car owner</p>
      <div className="issue-photo-thumb">
        {url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Sample photo of the problem" />
        )}
        <span className="issue-photo-hint">Tap to enlarge</span>
      </div>
    </div>
  );
}

export function SceneOnTheWay({ t, photoUrl }: { t: number; photoUrl: string }) {
  const accepted = t >= 3.6;
  const since = Math.max(0, t - 3.6);
  const acceptedAtMs = Date.now() - since * 1000;
  const trip = trackingState({
    status: "accepted",
    acceptedAtMs,
    etaMinutes: ETA_MINUTES,
    nowMs: Date.now(),
    speed: TRIP_SPEED,
  });
  // The parts card runs on its own timer, so hand it an accept time that is "older": ready at about 6 s.
  const partsJob = sampleJob({ accepted_at: new Date(Date.now() - since * 3000).toISOString() });

  let tech: Focus = null;
  if (t >= 1 && t < 3.9) tech = { key: "accept", find: byText(".btn", "Accept this job"), tap: t > 3 };
  else if (t >= 4 && t < 8.3) tech = { key: "photo", find: q(".issue-photo") };
  else if (t >= 8.3 && t < 12.9) tech = { key: "ready", find: q(".parts-head") };
  else if (t >= 12.9 && t < 14.6) tech = { key: "store", find: byText(".parts-card p", "Store:") };
  else if (t >= 14.6 && t < 16.8) tech = { key: "pin", find: q(".pickup-pin") };
  else if (t >= 16.8 && t < 18.8) tech = { key: "id", find: q(".id-reminder") };

  let owner: Focus = null;
  if (t >= 18.8 && t < 21.6) owner = { key: "map", find: q(".track-map") };
  else if (t >= 21.6) owner = { key: "mech", find: q(".mech-card") };

  return (
    <div className="demo-split">
      <Phone label="Car owner">
        <AppBar who="Car owner" />
        <Screen focus={owner} page={accepted ? "matched" : "waiting"}>
          <div className="demo-pad">
            {!accepted ? (
              <div className="card">
                <span className="badge">Looking for a technician</span>
                <h2 className="pay-title">Payment received. Your request has been sent</h2>
                <p className="muted">Verified technicians can see it right now.</p>
              </div>
            ) : (
              <div className="card job-matched">
                <span className="badge badge-success">You&rsquo;re matched!</span>
                <h2 className="pay-title">Rosa is on the way</h2>
                <div className="tracker">
                  <div className="tracker-status">
                    <div>
                      <p className="tracker-label">{trip.label}</p>
                    </div>
                    <p className="tracker-eta">{trip.etaText}</p>
                  </div>
                  <TrackingMap
                    points={ROUTE}
                    status="accepted"
                    acceptedAtMs={acceptedAtMs}
                    etaMinutes={ETA_MINUTES}
                    speed={TRIP_SPEED}
                  />
                  <div className="mech-card">
                    <div className="mech-row">
                      <div className="mech-avatar" aria-hidden="true">
                        R
                      </div>
                      <div className="mech-who">
                        <p className="mech-name">Rosa</p>
                        <p className="mech-sub">
                          <span className="mech-rating">★ 5.0</span>
                          <span>White Ford Transit</span>
                        </p>
                      </div>
                    </div>
                    <div className="mech-tags">
                      <span className="badge badge-success">Verified technician</span>
                      <span className="badge badge-success">ASE Certified</span>
                    </div>
                    <p className="match-demo-note">Demo tracking: position, rating and van are simulated.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Screen>
      </Phone>
      <Phone label="Technician">
        <AppBar who="Technician" />
        <Screen focus={tech} page={accepted ? "job" : "open"}>
          <div className="demo-pad">
            {!accepted ? (
              <div className="card job-card job-new">
                <span className="badge badge-new">New</span>
                <strong>Diagnosis visit</strong>
                <p className="small">2021 Ford F-150</p>
                <p className="muted small">Frisco · just now</p>
                <IssuePhotoView url={photoUrl} />
                <p className="small">
                  <strong>You receive $72.00</strong> when you arrive.
                </p>
                <div className="btn btn-primary">Accept this job</div>
              </div>
            ) : (
              <div className="card job-matched">
                <span className="badge badge-success">Assigned to you</span>
                <p>
                  <strong>Sam</strong> is expecting you in about {ETA_MINUTES} minutes.
                </p>
                <IssuePhotoView url={photoUrl} />
                <PartsPickupCard request={partsJob} />
              </div>
            )}
          </div>
        </Screen>
      </Phone>
    </div>
  );
}

export function SceneRepair({ t, run }: { t: number; run: number }) {
  const tech = useRef<HTMLDivElement>(null);
  const safetyId = "demo-tour-" + run;
  // The real safety check remembers its ticks on this device; start each replay unticked.
  useState(() => {
    try {
      localStorage.removeItem("nemago.safety." + safetyId);
    } catch {
      // Nothing was saved.
    }
    return true;
  });

  // Who is looking at what, by time.
  const techPage =
    t < 5.3 ? "safety" : t < 8 ? "form" : t < 15.4 ? "sent" : t < 18.4 ? "repairing" : t < 21.4 ? "waiting" : "done";
  const ownerPage =
    t < 8 ? "arrived" : t < 15.4 ? "quote" : t < 18.4 ? "approved" : t < 21.4 ? "balance" : t < 25 ? "receipt" : "tip";

  useEffect(() => {
    const root = tech.current;
    if (!root) return;
    if (techPage === "safety") {
      const boxes = root.querySelectorAll(".safety-row input");
      if (t >= 1.2) tick(boxes[0]);
      if (t >= 2.2) tick(boxes[1]);
      setValue(field("Diagnostic entry")(root), typed("Cracked upper coolant hose", t, 3.2, 4.6));
    }
    if (techPage === "form") {
      setValue(field("Issue summary")(root), "Upper coolant hose is cracked");
      setValue(field("Required repair")(root), "Replace the hose and clamps, refill and test the coolant.");
      const photo = byText("button", "Use sample under-hood photo")(root);
      if (photo instanceof HTMLButtonElement && photo.getAttribute("aria-pressed") !== "true") photo.click();
      setValue(field("Parts total")(root), "120.00");
      setValue(field("Labor total")(root), "200.00");
      setValue(field("Repair date")(root), addDays(todayInDallas(), 1));
      setValue(field("Time window")(root), "10:00");
    }
  }, [t, techPage]);

  let techFocus: Focus = null;
  if (techPage === "safety") {
    if (t < 3) techFocus = { key: "safety", find: q(".safety-check"), tap: (t > 1 && t < 1.5) || (t > 2 && t < 2.5) };
    else techFocus = { key: "diagnosis", find: field("Diagnostic entry"), tap: t > 4.8 };
  } else if (techPage === "form") {
    if (t < 6.8) techFocus = { key: "proof", find: byText("button", "sample under-hood photo") };
    else techFocus = { key: "send", find: byText("button", "Send Repair Quote"), tap: t > 7.4 };
  } else if (techPage === "repairing") {
    if (t >= 16.6) techFocus = { key: "finish", find: byText(".btn", "Mark Repair Complete"), tap: t > 17.8 };
  }

  let ownerFocus: Focus = null;
  if (ownerPage === "quote") {
    if (t < 9.6) ownerFocus = { key: "proof", find: q(".gate-card img, .gate-card svg") };
    else if (t < 12.3) ownerFocus = { key: "credit", find: byText(".repair-math div", "Diagnostic Credit") };
    else ownerFocus = { key: "approve", find: byText("button", "Approve Repair Quote"), tap: t > 14.6 };
  } else if (ownerPage === "balance") {
    ownerFocus = { key: "pay", find: byText("button", "Pay Final Balance"), tap: t > 20.6 };
  } else if (ownerPage === "receipt") {
    if (t < 23.6) ownerFocus = { key: "warranty-badge", find: q(".badge-warranty") };
    else ownerFocus = { key: "warranty", find: byText(".receipt > *", "manufacturer") };
  } else if (ownerPage === "tip") {
    if (t < 26.4) ownerFocus = { key: "stars", find: q(".stars") };
    else ownerFocus = { key: "tip", find: q(".demo-tip") };
  }

  const math = repairMath(12000, 20000);
  const when = formatRepairWhen(addDays(todayInDallas(), 1), "10:00");

  return (
    <div className="demo-split">
      <Phone label="Car owner">
        <AppBar who="Car owner" />
        <Screen focus={ownerFocus} page={ownerPage}>
          <div className="demo-pad">
            {ownerPage === "arrived" && (
              <div className="card job-matched">
                <span className="badge badge-success">Your technician has arrived</span>
                <h2 className="pay-title">Rosa is with your car</h2>
                <p className="muted">A repair quote appears here if anything needs fixing.</p>
              </div>
            )}
            {ownerPage === "quote" && (
              <RepairQuoteGate quote={sampleQuote("sent")} mechanicName="Rosa" onChanged={nothing} />
            )}
            {ownerPage === "approved" && (
              <RepairProgress quote={sampleQuote("approved")} mechanicName="Rosa" onChanged={nothing} />
            )}
            {ownerPage === "balance" && (
              <RepairProgress quote={sampleQuote("balance_due")} mechanicName="Rosa" onChanged={nothing} />
            )}
            {ownerPage === "receipt" && (
              <DigitalReceipt request={sampleJob({ status: "completed" })} quote={sampleQuote("completed")} />
            )}
            {ownerPage === "tip" && (
              <div className="card rate-card">
                <span className="badge badge-success">Job completed</span>
                <h2 className="pay-title">Rate &amp; Tip Your Technician</h2>
                <div className="stars">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" className={"star" + (t >= 25.4 ? " star-on" : "")}>
                      ★
                    </button>
                  ))}
                </div>
                <div className="demo-chips">
                  {REVIEW_TAGS.map((tag) => (
                    <span key={tag.id}>{tag.label}</span>
                  ))}
                </div>
                <div className="demo-tip">
                  <div className="demo-chips">
                    {TIP_PRESETS_CENTS.map((cents) => (
                      <span key={cents} className={cents === 1000 && t >= 26.6 ? "on" : ""}>
                        {formatCents(cents)}
                      </span>
                    ))}
                  </div>
                  <p className="small">
                    <strong>{TIP_NOTE}</strong>
                  </p>
                </div>
              </div>
            )}
          </div>
        </Screen>
      </Phone>
      <Phone label="Technician">
        <AppBar who="Technician" />
        <Screen focus={techFocus} contentRef={tech} page={techPage}>
          <div className="demo-pad">
            {techPage === "safety" && (
              <div className="card job-matched">
                <span className="badge badge-success">You&rsquo;ve arrived</span>
                <p className="small">
                  <strong>Vehicle:</strong> 2021 Ford F-150
                </p>
                <SafetyCheck requestId={safetyId}>
                  <div className="form">
                    <label>
                      Diagnostic entry: what did you find?
                      <textarea rows={3} defaultValue="" />
                    </label>
                    <div className="btn btn-primary">Record diagnosis</div>
                  </div>
                </SafetyCheck>
              </div>
            )}
            {techPage === "form" && (
              <div className="card job-matched">
                <RepairQuoteForm requestId="demo-job" disabled={false} onSent={nothing} onError={() => {}} />
              </div>
            )}
            {techPage === "sent" && (
              <div className="card job-matched">
                <div className="gate-card">
                  <span className="badge">Quote sent</span>
                  <h3 className="gate-title">Waiting for the car owner</h3>
                  <p className="small">
                    <strong>Upper coolant hose is cracked</strong>
                    <br />
                    {when}
                    <br />
                    Balance due from the car owner: <strong>{formatCents(math.netDueCents)}</strong>
                  </p>
                  <p className="muted small">Don&rsquo;t start the repair until they approve.</p>
                </div>
              </div>
            )}
            {(techPage === "repairing" || techPage === "waiting") && (
              <div className="card job-matched">
                <span className="badge badge-success">
                  {techPage === "repairing" ? "Quote approved" : "Waiting for payment"}
                </span>
                <div className="gate-card gate-done">
                  <h3 className="gate-title">{techPage === "repairing" ? "Repair in progress" : "Repair finished"}</h3>
                  <p className="small">
                    <strong>You receive {formatCents(math.mechanicPayoutCents)}</strong> when the car owner pays.
                  </p>
                </div>
                {techPage === "repairing" && <div className="btn btn-primary">Mark Repair Complete</div>}
              </div>
            )}
            {techPage === "done" && (
              <div className="card">
                <span className="badge badge-success">Completed</span>
                <p className="small">
                  <strong>Repair completed and paid.</strong> {formatCents(math.mechanicPayoutCents)} was sent to your
                  Stripe account for the repair.
                </p>
              </div>
            )}
          </div>
        </Screen>
      </Phone>
    </div>
  );
}

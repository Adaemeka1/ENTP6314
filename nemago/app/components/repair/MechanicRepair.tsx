"use client";

import { useEffect, useState } from "react";
import { IssuePhoto } from "@/components/IssuePhoto";
import { PartsPickupCard } from "@/components/booking/PartsPickupCard";
import { RepairQuoteForm } from "@/components/repair/RepairQuoteForm";
import { contactOf, friendlyError, postJson, type DispatchRequest } from "@/lib/dispatch";
import { formatCents } from "@/lib/fees";
import { MECHANIC_PERCENT, mechanicPayoutCents } from "@/lib/pricing";
import { CANCEL_REASONS, cancelReasonLabel, formatRepairWhen } from "@/lib/repair";
import { createClient } from "@/lib/supabase/client";
import { useRepairQuote, type RepairQuote } from "@/lib/useRepairQuote";

// Sends a repair payout that is still due (a retry, or a repair paid under the earlier
// flow). Safe to tap again.
async function sendRepairPayout(requestId: string) {
  const { ok, data } = await postJson("/api/repair/complete", { requestId });
  return {
    ok,
    message: ok
      ? ""
      : data.error === "payout_failed"
        ? "The repair is marked complete, but the payout hit a problem. Tap “Try payout again”."
        : friendlyError(data.error),
  };
}

// The mechanic's card for a diagnosis job after they recorded the diagnosis. This is where
// they send the repair quote and wait for the driver's answer.
export function DiagnosedJobCard({
  request: r,
  earningsText,
  busy,
  onCompleteJob,
  onReload,
  onMessage,
}: {
  request: DispatchRequest;
  earningsText: string | null;
  busy: boolean;
  onCompleteJob: (id: string) => void;
  onReload: () => Promise<void>;
  onMessage: (message: string) => void;
}) {
  const { quote, reload, loaded, unavailable } = useRepairQuote(r.id);

  async function refresh() {
    await Promise.all([reload(), onReload()]);
  }

  return (
    <div className="card job-matched">
      <span className="badge badge-success">Diagnosis recorded</span>
      <p className="diagnosis-text">{r.diagnosis}</p>
      <IssuePhoto requestId={r.id} />
      <p className="small">
        <strong>Go to:</strong> {contactOf(r)?.address}
      </p>
      <p className="muted small">
        Your {earningsText} {r.payout_status === "paid_out" ? "was already paid when you arrived." : "is paid as soon as your arrival payout goes through."}
      </p>

      {loaded && !unavailable && !quote && (
        <RepairQuoteForm requestId={r.id} disabled={busy} onSent={refresh} onError={onMessage} />
      )}

      {quote?.status === "sent" && <QuoteSentSummary quote={quote} />}

      <p className="muted small">
        {quote?.status === "sent"
          ? "Marking the job complete instead withdraws your quote."
          : "No repair needed? Mark the visit complete once you are done."}
      </p>
      <button
        type="button"
        className={quote ? "btn btn-google" : "btn btn-primary"}
        onClick={() => onCompleteJob(r.id)}
        disabled={busy}
      >
        {busy ? "Completing…" : "Mark job complete"}
      </button>
    </div>
  );
}

// After the driver approves: the mechanic does the repair, taps "Mark Repair Complete", and
// waits while the driver pays. The job completes (and the mechanic is paid) when they do.
export function RepairInProgressCard({
  request: r,
  earningsText,
  onReload,
  onMessage,
}: {
  request: DispatchRequest;
  earningsText: string | null;
  onReload: () => Promise<void>;
  onMessage: (message: string) => void;
}) {
  const { quote, reload } = useRepairQuote(r.id);
  const [finishing, setFinishing] = useState(false);
  const owner = contactOf(r)?.driver_first_name ?? "The car owner";
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  async function cancelRepair() {
    if (
      !window.confirm(
        `Close this repair (${cancelReasonLabel(reason)})? The car owner is not charged for the repair, you get no repair payment, and this can't be undone.`,
      )
    ) {
      return;
    }
    setCancelling(true);
    onMessage("");
    const { error } = await createClient().rpc("cancel_repair", { p_request_id: r.id, p_reason: reason });
    if (error) onMessage(friendlyError(error.message));
    // The job closed, so delete the car owner's issue photo right away.
    else void postJson("/api/photo/purge", {});
    await Promise.all([reload(), onReload()]);
    setCancelling(false);
  }

  async function finishRepair(amount: string) {
    if (!window.confirm(`Tap OK only when the repair is finished. The car owner is then asked to pay ${amount}.`)) {
      return;
    }
    setFinishing(true);
    onMessage("");
    const { error } = await createClient().rpc("mark_repair_complete", { p_request_id: r.id });
    if (error) onMessage(friendlyError(error.message));
    await Promise.all([reload(), onReload()]);
    setFinishing(false);
  }

  const due = quote?.status === "balance_due";
  return (
    <div className="card job-matched">
      <span className={due ? "badge" : "badge badge-success"}>{due ? "Waiting for payment" : "Quote approved"}</span>
      <p className="diagnosis-text">{r.diagnosis}</p>
      <IssuePhoto requestId={r.id} />
      <p className="small">
        <strong>Go to:</strong> {contactOf(r)?.address}
      </p>
      <p className="muted small">
        Your {earningsText}{" "}
        {r.payout_status === "paid_out" ? "was already paid when you arrived." : "visit payout can be retried once the job is complete."}
      </p>

      {quote && (
        <div className={due ? "gate-card" : "gate-card gate-done"} aria-live="polite">
          <h3 className="gate-title">{due ? "Repair finished" : "Repair in progress"}</h3>
          <div className="gate-when">
            <strong>{owner} expects you</strong>
            <span>{formatRepairWhen(quote.repair_date, quote.window_start)}</span>
          </div>
          <p className="small">
            <strong>{quote.issue_summary}</strong>
          </p>
          {due ? (
            <p className="small">
              {owner} has been asked to pay <strong>{formatCents(quote.net_due_cents)}</strong> in the app. Please stay until
              this job shows as completed. Your <strong>{formatCents(quote.mechanic_payout_cents)}</strong> is sent
              automatically when they pay.
            </p>
          ) : (
            <p className="small">
              <strong>You receive {formatCents(quote.mechanic_payout_cents)}</strong> when the car owner pays the balance
              after the repair ({MECHANIC_PERCENT}% of labor beyond the diagnosis fee).
            </p>
          )}
        </div>
      )}

      {quote?.status === "approved" && (
        <>
          <PartsPickupCard request={r} />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => finishRepair(formatCents(quote.net_due_cents))}
            disabled={finishing || cancelling}
          >
            {finishing ? "Saving…" : "Mark Repair Complete"}
          </button>
          <div className="form repair-cancel">
            <label>
              Can&rsquo;t do this repair? Choose a reason
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">Choose…</option>
                {CANCEL_REASONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn btn-google"
              onClick={cancelRepair}
              disabled={!reason || finishing || cancelling}
            >
              {cancelling ? "Closing…" : "Can't Complete / Cancel Repair"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function QuoteSentSummary({ quote }: { quote: RepairQuote }) {
  return (
    <div className="gate-card">
      <span className="badge">Quote sent</span>
      <h3 className="gate-title">Waiting for the car owner</h3>
      <p className="small">
        <strong>{quote.issue_summary}</strong>
        <br />
        {formatRepairWhen(quote.repair_date, quote.window_start)}
        <br />
        Balance due from the car owner: <strong>{formatCents(quote.net_due_cents)}</strong>
      </p>
      <p className="muted small">
        This updates by itself when they approve or decline. Don&rsquo;t start the repair until they approve. They pay
        after you finish.
      </p>
    </div>
  );
}

// The top of a cancelled job's card: either the car owner cancelled the visit, or the
// technician closed an approved repair.
export function CancelledJobHeader({ requestId }: { requestId: string }) {
  const { quote, loaded } = useRepairQuote(requestId, false);
  if (!loaded) return <span className="badge">Cancelled</span>;
  if (quote?.status === "cancelled") {
    return (
      <>
        <span className="badge">Repair cancelled</span>
        <p className="muted small">
          You closed this repair. Reason: {cancelReasonLabel(quote.cancel_reason)}. No repair payment is due; you keep your{" "}
          {MECHANIC_PERCENT}% of the visit.
        </p>
      </>
    );
  }
  return (
    <>
      <span className="badge">Cancelled by the car owner after you arrived</span>
      <p className="muted small">
        The car owner cancelled after you arrived, so the payment is not refunded and you&rsquo;re still paid your{" "}
        {MECHANIC_PERCENT}%.
      </p>
    </>
  );
}

// On a closed job: the approved repair (with the button that pays the mechanic when the work
// is done), how the repair ended, and a retry if the repair payout failed.
export function RepairPayoutNote({
  request,
  onReload,
  onMessage,
}: {
  request: DispatchRequest;
  onReload: () => Promise<void>;
  onMessage: (message: string) => void;
}) {
  const requestId = request.id;
  const { quote, reload } = useRepairQuote(requestId, false);
  const [busy, setBusy] = useState(false);
  // The automatic payout takes a moment after the driver pays: keep checking until it's done.
  const sending = quote?.status === "completed" && quote.payout_status === "pending";
  useEffect(() => {
    if (!sending) return;
    const timer = setInterval(reload, 4000);
    return () => clearInterval(timer);
  }, [sending, reload]);
  if (!quote || (quote.status !== "paid" && quote.status !== "completed" && quote.status !== "declined")) return null;

  if (quote.status === "declined") {
    return (
      <p className="muted small">
        The car owner declined the repair. You keep the {formatCents(mechanicPayoutCents(quote.credit_cents))} you were paid on arrival.
      </p>
    );
  }

  async function finish() {
    setBusy(true);
    onMessage("");
    const { message } = await sendRepairPayout(requestId);
    if (message) onMessage(message);
    await Promise.all([reload(), onReload()]);
    setBusy(false);
  }

  if (quote.status === "paid") {
    return (
      <>
        <div className="gate-card gate-done">
          <span className="badge badge-success">Repair approved and paid</span>
          <h3 className="gate-title">Repair scheduled</h3>
          <div className="gate-when">
            <strong>{contactOf(request)?.driver_first_name ?? "The car owner"} expects you</strong>
            <span>{formatRepairWhen(quote.repair_date, quote.window_start)}</span>
          </div>
          <p className="small">
            <strong>{quote.issue_summary}</strong>
          </p>
          <p className="small">
            <strong>You receive {formatCents(quote.mechanic_payout_cents)}</strong> when you mark the repair complete (
            {MECHANIC_PERCENT}% of labor beyond the diagnosis fee).
          </p>
        </div>
        <PartsPickupCard request={request} />
        <button type="button" className="btn btn-primary" onClick={finish} disabled={busy}>
          {busy ? "Completing…" : "Mark repair complete"}
        </button>
      </>
    );
  }

  return (
    <div className="repair-payout">
      <p className="small">
        <strong>Repair completed and paid.</strong>{" "}
        {quote.payout_status === "paid_out" &&
          (quote.mechanic_payout_cents > 0
            ? `${formatCents(quote.mechanic_payout_cents)} was sent to your Stripe account for the repair.`
            : "No extra repair payout is due: the labor was covered by the diagnosis fee.")}
        {quote.payout_status === "pending" && "Sending your repair payout…"}
        {quote.payout_status === "failed" && "Your repair payout hit a problem."}
      </p>
      {quote.payout_status === "failed" && (
        <button type="button" className="btn btn-primary" onClick={finish} disabled={busy}>
          {busy ? "Trying…" : "Try payout again"}
        </button>
      )}
    </div>
  );
}

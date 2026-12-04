"use client";

import { useState } from "react";
import { PartsTrustBadge } from "@/components/booking/PartsTrustBadge";
import { WarrantyNotice } from "@/components/booking/WarrantyNotice";
import { DemoPhoto } from "@/components/repair/DemoPhoto";
import { RepairBreakdown } from "@/components/repair/RepairBreakdown";
import { friendlyError, postJson } from "@/lib/dispatch";
import { formatCents } from "@/lib/fees";
import { cancelReasonLabel, formatRepairWhen } from "@/lib/repair";
import { createClient } from "@/lib/supabase/client";
import type { RepairQuote } from "@/lib/useRepairQuote";

// The Secondary Approval Gate, as the driver sees it: the mechanic's repair quote with
// photo proof, a plain-English summary, the proposed date and time, and the math.
// "Approve Repair Quote" locks in the quote so the repair can start (nothing is charged);
// "Decline Repair" closes the job (the mechanic keeps the 90% of the $80 they were paid
// on arrival). The balance is paid later, once the repair is finished (RepairProgress).
export function RepairQuoteGate({
  quote,
  mechanicName,
  onChanged,
}: {
  quote: RepairQuote;
  mechanicName: string | null;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<"" | "approve" | "decline">("");
  const [message, setMessage] = useState("");
  const name = mechanicName ?? "Your technician";

  async function approve() {
    if (
      !window.confirm(
        `Approve this repair quote? Nothing is charged now. You pay ${formatCents(quote.net_due_cents)} in the app after the repair is finished. Once approved, only your technician can cancel it.`,
      )
    ) {
      return;
    }
    setBusy("approve");
    setMessage("");
    const { error } = await createClient().rpc("approve_repair_quote", { p_request_id: quote.request_id });
    if (error) setMessage(friendlyError(error.message));
    await onChanged();
    setBusy("");
  }

  async function decline() {
    if (
      !window.confirm(
        `Decline this repair? The job will close. Your ${formatCents(quote.credit_cents)} diagnosis fee is not refunded, and you won't be charged for the repair.`,
      )
    ) {
      return;
    }
    setBusy("decline");
    setMessage("");
    const { error } = await createClient().rpc("decline_repair_quote", { p_request_id: quote.request_id });
    if (error) setMessage(friendlyError(error.message));
    await onChanged();
    setBusy("");
  }

  return (
    <section className="gate-card" aria-labelledby="gate-title">
      <span className="badge">Approval needed</span>
      <h3 id="gate-title" className="gate-title">
        {name} sent a repair quote
      </h3>
      <p className="muted small">
        Nothing is charged now. Approve the quote before work starts, then pay the balance in the app once the repair is
        finished.
      </p>

      {message && <div className="notice notice-error">{message}</div>}

      <DemoPhoto id={quote.photo_id} />

      <h4 className="gate-sub">What&rsquo;s wrong</h4>
      <p>{quote.issue_summary}</p>
      <h4 className="gate-sub">The repair</h4>
      <p>{quote.repair_description}</p>

      <div className="gate-when">
        <strong>Proposed repair</strong>
        <span>{formatRepairWhen(quote.repair_date, quote.window_start)}</span>
      </div>

      <RepairBreakdown partsCents={quote.parts_cents} laborCents={quote.labor_cents} />
      <PartsTrustBadge />
      <WarrantyNotice />

      <button type="button" className="btn btn-primary" onClick={approve} disabled={busy !== ""}>
        {busy === "approve" ? "Approving…" : "Approve Repair Quote"}
      </button>
      <p className="muted small">Nothing is charged today. You pay in the app only after the repair is finished.</p>
      <button type="button" className="btn btn-google" onClick={decline} disabled={busy !== ""}>
        {busy === "decline" ? "Closing…" : "Decline Repair"}
      </button>
      <p className="muted small">
        If you decline, the job closes and your technician keeps their share of the {formatCents(quote.credit_cents)}{" "}
        diagnosis fee.
      </p>
    </section>
  );
}

// After approval: first the repair is under way, then (once the technician marks it
// complete) the driver pays the final balance in Stripe Checkout.
export function RepairProgress({
  quote,
  mechanicName,
  checkout,
  onChanged,
}: {
  quote: RepairQuote;
  mechanicName: string | null;
  checkout?: string;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const name = mechanicName ?? "Your technician";

  async function pay() {
    setBusy(true);
    setMessage("");
    const { ok, data } = await postJson("/api/repair/pay", { requestId: quote.request_id });
    if (ok && typeof data.url === "string") {
      window.location.assign(data.url);
      return;
    }
    setMessage(friendlyError(data.error));
    await onChanged();
    setBusy(false);
  }

  if (quote.status === "approved") {
    return (
      <section className="gate-card gate-done" aria-live="polite">
        <span className="badge badge-success">Quote approved</span>
        <h3 className="gate-title">Your repair is in progress</h3>
        <div className="gate-when">
          <strong>Repair time</strong>
          <span>{formatRepairWhen(quote.repair_date, quote.window_start)}</span>
        </div>
        <p className="small">
          <strong>{quote.issue_summary}</strong>
        </p>
        <RepairBreakdown partsCents={quote.parts_cents} laborCents={quote.labor_cents} />
        <p className="muted small">
          Nothing has been charged for the repair. When {name} marks it complete, a &ldquo;Pay Final Balance&rdquo; button
          appears here.
        </p>
      </section>
    );
  }

  return (
    <section className="gate-card" aria-labelledby="balance-title">
      <span className="badge">Payment due</span>
      <h3 id="balance-title" className="gate-title">
        {name} finished your repair
      </h3>
      <p className="muted small">Please pay the final balance in the app before your technician leaves.</p>

      {checkout === "repair_success" && (
        <div className="notice notice-success">
          Thanks! We&rsquo;re confirming your payment with Stripe. This usually takes a few seconds.
        </div>
      )}
      {checkout === "repair_cancelled" && (
        <div className="notice notice-error">Your payment wasn&rsquo;t completed. Please try again.</div>
      )}
      {message && <div className="notice notice-error">{message}</div>}

      <p className="small">
        <strong>{quote.issue_summary}</strong>
      </p>
      <RepairBreakdown partsCents={quote.parts_cents} laborCents={quote.labor_cents} />
      <WarrantyNotice />

      <button type="button" className="btn btn-primary" onClick={pay} disabled={busy}>
        {busy ? "Taking you to payment…" : `Pay Final Balance · ${formatCents(quote.net_due_cents)}`}
      </button>
    </section>
  );
}

// What happened to the quote, shown after the job is closed.
export function RepairOutcomeNote({ quote }: { quote: RepairQuote }) {
  if (quote.status === "cancelled") {
    return (
      <div className="notice notice-success">
        Your technician closed the repair ({quote.issue_summary}). Reason: {cancelReasonLabel(quote.cancel_reason)}. You
        weren&rsquo;t charged for the repair, your visit payment is not refunded, and you can book again.
      </div>
    );
  }
  if (quote.status === "paid") {
    return (
      <div className="notice notice-success">
        Repair approved and paid ({formatCents(quote.net_due_cents)}). Your technician will arrive{" "}
        {formatRepairWhen(quote.repair_date, quote.window_start)} to fix: {quote.issue_summary}.
      </div>
    );
  }
  if (quote.status === "completed") {
    return (
      <div className="notice notice-success">
        Your repair ({quote.issue_summary}) was completed. You paid {formatCents(quote.net_due_cents)} for the repair
        balance, on top of your diagnosis fee.
      </div>
    );
  }
  if (quote.status === "declined") {
    return (
      <div className="notice notice-success">
        You declined the repair, so the job was closed. You weren&rsquo;t charged for the repair.
      </div>
    );
  }
  return null;
}

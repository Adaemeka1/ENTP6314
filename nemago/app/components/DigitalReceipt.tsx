import { WarrantyNotice } from "@/components/booking/WarrantyNotice";
import { bookingTitle } from "@/components/booking/ReceiptDetails";
import { linesFromTransaction } from "@/components/booking/CheckoutSummary";
import { transactionOf, vehicleLabel, type DispatchRequest } from "@/lib/dispatch";
import { formatCents } from "@/lib/fees";
import { LABOR_WARRANTY_BADGE } from "@/lib/warranty";
import type { RepairQuote } from "@/lib/useRepairQuote";

// The driver's Digital Receipt & Warranty Summary, shown once a job is completed: what they
// paid at booking, the approved repair (parts, labor and the $80.00 diagnostic credit applied),
// the total, and the workmanship warranty. All amounts come from what the database stored.
export function DigitalReceipt({ request, quote }: { request: DispatchRequest; quote: RepairQuote | null }) {
  const tx = transactionOf(request);
  if (!tx || request.price_cents === null) return null;

  const repaired = quote?.status === "paid" || quote?.status === "completed" ? quote : null;
  const visit = linesFromTransaction(tx, request.booking_type);
  const totalCents = request.price_cents + (repaired ? repaired.net_due_cents : 0);
  // The workmanship warranty covers work that was done: a fixed-price service or an approved repair.
  const warrantyApplies = request.booking_type === "fixed_price" || repaired !== null;
  const vehicle = vehicleLabel(request);

  return (
    <section className="receipt" aria-labelledby="receipt-title">
      <div className="receipt-head">
        <div>
          <span className="badge badge-success">Job complete</span>
          <h3 id="receipt-title" className="receipt-title">
            Digital Receipt &amp; Warranty Summary
          </h3>
          <p className="muted small">
            {bookingTitle(request)}
            {vehicle && " · " + vehicle}
            {request.mechanic_first_name && " · Technician " + request.mechanic_first_name}
          </p>
        </div>
        {warrantyApplies && <span className="badge badge-warranty">{LABOR_WARRANTY_BADGE}</span>}
      </div>

      <h4 className="receipt-sub">{request.booking_type === "diagnosis" ? "Your diagnosis visit" : "Your service"}</h4>
      {visit.map((line) => (
        <div key={line.label} className="receipt-line">
          <span>{line.label}</span>
          <strong>{formatCents(line.cents)}</strong>
        </div>
      ))}

      {repaired && (
        <>
          <h4 className="receipt-sub">Approved repair: {repaired.issue_summary}</h4>
          <div className="receipt-line">
            <span>
              NemaGo Sourced Parts
              <small className="line-note">Commercial-grade, manufacturer&rsquo;s warranty</small>
            </span>
            <strong>{formatCents(repaired.parts_cents)}</strong>
          </div>
          <div className="receipt-line">
            <span>Repair Labor</span>
            <strong>{formatCents(repaired.labor_cents)}</strong>
          </div>
          <div className="receipt-line receipt-credit">
            <span>
              Diagnostic Credit applied
              <small className="line-note">Your {formatCents(repaired.credit_cents)} diagnosis fee, credited to the repair</small>
            </span>
            <strong>−{formatCents(repaired.credit_cents)}</strong>
          </div>
          <div className="receipt-line">
            <span>Repair balance paid</span>
            <strong>{formatCents(repaired.net_due_cents)}</strong>
          </div>
        </>
      )}

      <div className="receipt-line receipt-total">
        <span>Total paid</span>
        <strong>{formatCents(totalCents)}</strong>
      </div>

      {!warrantyApplies && (
        <p className="muted small">
          No repair was done on this visit, so no workmanship warranty applies. If you approve a repair later, it
          will carry the warranty below.
        </p>
      )}
      <WarrantyNotice />
    </section>
  );
}

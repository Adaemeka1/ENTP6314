import { WARRANTY_NOTICE } from "@/lib/warranty";

// The two-tier warranty policy, shown next to the parts policy on every checkout screen.
export function WarrantyNotice() {
  return (
    <div className="trust-banner" role="note">
      <span className="badge badge-success">Warranty</span>
      <p>{WARRANTY_NOTICE}</p>
    </div>
  );
}

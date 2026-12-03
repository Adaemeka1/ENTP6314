import Link from "next/link";
import { BatteryIcon, BrakeIcon, DiagnosticIcon, OilIcon, StarterIcon } from "@/components/site/Icons";
import { DIAGNOSTIC_FEE_CENTS, DISPATCH_FEE_CENTS, formatCents } from "@/lib/fees";
import { tieredPriceDollars } from "@/lib/pricing";
import { findService } from "@/lib/services";
import { TIERS } from "@/lib/vehicleTier";

// Sample starting prices, worked out from the same menu and vehicle tiers the checkout uses,
// so the storefront can't drift from what a driver is actually charged. Alternator and starter
// work isn't on the fixed-price menu, so it honestly starts with a diagnosis visit.
const CARDS = [
  { title: "Brakes", detail: "Front brake pad replacement", serviceId: "front_brake_pads", Icon: BrakeIcon },
  { title: "Battery", detail: "Battery replacement, parts and labor", serviceId: "battery", Icon: BatteryIcon },
  { title: "Oil & Fluids", detail: "Full synthetic oil and filter change", serviceId: "oil_change", Icon: OilIcon },
  { title: "Alternator / Starter", detail: "Won't start or not charging? We diagnose it first, then quote the repair", serviceId: null, Icon: StarterIcon },
  { title: "Diagnostics", detail: "Check engine light, noises and mystery problems", serviceId: null, Icon: DiagnosticIcon },
];

const dollars = (n: number) => "$" + n.toLocaleString("en-US");

export function ServiceCards() {
  return (
    <div className="service-grid">
      {CARDS.map(({ title, detail, serviceId, Icon }) => {
        const service = serviceId ? findService(serviceId) : null;
        return (
          <article key={title} className="service-card">
            <span className="service-icon">
              <Icon />
            </span>
            <h3>{title}</h3>
            <p className="muted small">{detail}</p>
            {service ? (
              <>
                <p className="service-price">
                  From <strong>{dollars(tieredPriceDollars(service.baseDollars, TIERS[1].multiplierPct))}</strong>
                </p>
                <ul className="tier-list">
                  {[TIERS[1], TIERS[2], TIERS[3]].map((tier) => (
                    <li key={tier.tier}>
                      <span>{tier.label.replace(/ Tier$/, "")}</span>
                      <strong>{dollars(tieredPriceDollars(service.baseDollars, tier.multiplierPct))}</strong>
                    </li>
                  ))}
                </ul>
                <p className="muted small">Plus the {formatCents(DISPATCH_FEE_CENTS)} dispatch fee.</p>
                <Link href="/driver/book/service" className="service-link">
                  Book this service →
                </Link>
              </>
            ) : (
              <>
                <p className="service-price">
                  Visit <strong>{formatCents(DIAGNOSTIC_FEE_CENTS + DISPATCH_FEE_CENTS)}</strong>
                </p>
                <ul className="tier-list">
                  <li>
                    <span>Diagnosis (credited to an approved repair)</span>
                    <strong>{formatCents(DIAGNOSTIC_FEE_CENTS)}</strong>
                  </li>
                  <li>
                    <span>Dispatch fee</span>
                    <strong>{formatCents(DISPATCH_FEE_CENTS)}</strong>
                  </li>
                </ul>
                <p className="muted small">Same visit price for every vehicle tier.</p>
                <Link href="/driver/book/diagnosis" className="service-link">
                  Book a diagnosis →
                </Link>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}

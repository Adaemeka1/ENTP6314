"use client";

// Scenes 1 to 3: the public storefront and the two booking paths, using the real
// screen components. The forms are filled in by the tour; nothing is ever sent.

import { useEffect, useRef } from "react";
import { BookingChooser } from "@/components/booking/BookingChooser";
import { CheckoutSummary, linesFromPriced } from "@/components/booking/CheckoutSummary";
import { DiagnosisBooking } from "@/components/booking/DiagnosisBooking";
import { ServiceBooking } from "@/components/booking/ServiceBooking";
import { Landing } from "@/components/site/Landing";
import { Screen, byText, field, q, setValue, tick, typed, type Focus } from "@/components/demo/Screen";
import { formatCents } from "@/lib/fees";
import { priceBooking } from "@/lib/pricing";

export function AppBar({ who }: { who: string }) {
  return (
    <div className="demo-appbar">
      <span className="logo">
        <span className="logo-mark" aria-hidden="true">
          N
        </span>
        NemaGo
      </span>
      <span className="demo-who">{who}</span>
    </div>
  );
}

export function Phone({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="demo-phone-col">
      <p className="demo-phone-label">{label}</p>
      <div className="demo-phone">{children}</div>
    </div>
  );
}

// The checklist beside a single phone: items light up as the tour reaches them.
function Highlights({ title, items }: { title: string; items: [on: boolean, text: string][] }) {
  return (
    <div className="demo-highlights">
      <h2>{title}</h2>
      <ul>
        {items.map(([on, text]) => (
          <li key={text} className={on ? "on" : ""}>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SceneHome({ t }: { t: number }) {
  const link = (text: string) => byText(".site-nav a", text);
  let focus: Focus = null;
  if (t >= 11 && t < 12.6) focus = { key: "pricing", find: link("Services"), fixed: true };
  else if (t >= 12.6 && t < 14.2) focus = { key: "faq", find: link("FAQ"), fixed: true };
  else if (t >= 14.2 && t < 16.2) focus = { key: "request", find: link("Request a Technician"), fixed: true, tap: t > 15.2 };
  else if (t >= 16.2) focus = { key: "tech", find: link("For Technicians"), fixed: true };

  return (
    <div className="demo-browser">
      <div className="demo-browser-bar" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>nemago-app.vercel.app</span>
      </div>
      <Screen focus={focus}>
        <Landing />
      </Screen>
      {t >= 3.5 && t < 10 && (
        <div className="demo-palette">
          <span>
            <i style={{ background: "#0f172a" }} />
            Navy
          </span>
          <span>
            <i style={{ background: "#38bdf8" }} />
            Sky blue
          </span>
          <span>
            <i style={{ background: "#ffffff" }} />
            White
          </span>
        </div>
      )}
    </div>
  );
}

export function ScenePathA({ t }: { t: number }) {
  const form = useRef<HTMLDivElement>(null);
  const booking = t >= 5;

  useEffect(() => {
    const root = form.current;
    if (!root || !booking) return;
    setValue(field("Year")(root), typed("2021", t, 5.4, 6.2));
    setValue(field("Make")(root), typed("Ford", t, 6.2, 7));
    setValue(field("Model")(root), typed("F-150", t, 7, 8));
    setValue(field("VIN")(root), typed("ABC-1234", t, 8, 8.6));
    if (t >= 12.6) {
      const card = byText(".service-card", "Front Brake Pad")(root);
      if (card instanceof HTMLButtonElement && card.getAttribute("aria-checked") !== "true") card.click();
    }
    if (t >= 13) {
      setValue(field("Your general area")(root), "West Plano");
      setValue(field("Where is your car?")(root), "Legacy Dr & Preston Rd");
    }
  }, [t, booking]);

  let focus: Focus = null;
  if (!booking) {
    if (t >= 1) focus = { key: "path-a", find: byText(".choice-card", "I Know What I Need"), tap: t > 4.2 };
  } else if (t < 9.8) focus = { key: "vehicle", find: q(".vehicle-grid") };
  else if (t < 12) focus = { key: "tier", find: q(".tier-badge") };
  else if (t < 13.8) focus = { key: "brakes", find: byText(".service-card", "Front Brake Pad"), tap: t > 12.4 };
  else focus = { key: "price", find: q(".price-breakdown") };

  return (
    <div className="demo-single">
      <Phone label="Car owner">
        <AppBar who="Car owner" />
        <Screen focus={focus} contentRef={form} page={booking ? "form" : "chooser"}>
          <div className="demo-pad">{booking ? <ServiceBooking vehicles={[]} /> : <BookingChooser />}</div>
        </Screen>
      </Phone>
      <Highlights
        title="Path A: I Know What I Need"
        items={[
          [t >= 8, "2021 Ford F-150"],
          [t >= 9.8, "Truck/SUV Tier detected"],
          [t >= 13.8, "Flat price locked upfront"],
          [t >= 14.8, "Labor + parts + $35 dispatch fee"],
        ]}
      />
    </div>
  );
}

const DIAGNOSIS = priceBooking({ type: "diagnosis" })!;

export function ScenePathB({ t }: { t: number }) {
  const form = useRef<HTMLDivElement>(null);
  const askedForPhoto = useRef(false);
  const booking = t >= 3.5;

  useEffect(() => {
    const root = form.current;
    if (!root || !booking) return;
    setValue(field("Year")(root), "2021");
    setValue(field("Make")(root), "Ford");
    setValue(field("Model")(root), "F-150");
    setValue(field("VIN")(root), "1FTFW1E50MFA12345");
    setValue(field("Describe the problem")(root), typed("Puddle under the engine and steam", t, 3.7, 5));
    setValue(field("Your general area")(root), "Frisco");
    setValue(field("Where is your car?")(root), "Main St & Dallas Pkwy");
    if (t >= 5.8) tick(root.querySelector(".consent-row input"));
    if (t >= 6.8 && !askedForPhoto.current) {
      const button = byText("button", "Use Sample Car Issue Photo")(root);
      if (button instanceof HTMLButtonElement) {
        askedForPhoto.current = true;
        button.click();
      }
    }
  }, [t, booking]);

  let focus: Focus = null;
  if (!booking) {
    if (t >= 1) focus = { key: "path-b", find: byText(".choice-card", "Something Is Wrong"), tap: t > 2.7 };
  } else if (t >= 4.9 && t < 6.5) focus = { key: "consent", find: q(".consent-row"), tap: t > 5.6 };
  else if (t >= 6.5 && t < 7.2)
    focus = { key: "sample", find: byText("button", "Use Sample Car Issue Photo"), tap: t > 6.7 };
  else if (t >= 7.2 && t < 9.4) focus = { key: "photo", find: q(".dropzone-frame") };
  else if (t >= 9.4 && t < 11.4) focus = { key: "summary", find: q(".price-breakdown") };
  else if (t >= 11.4 && t < 12.8)
    focus = { key: "pay", find: byText("button", "book a diagnosis"), tap: t > 12.2 };

  const matching = t >= 15;
  const overlay =
    t >= 12.8 ? (
      <div className="demo-overlay">
        {!matching ? (
          <div className="card">
            <span className="badge">Stripe Checkout · test mode (simulated)</span>
            <CheckoutSummary
              lines={linesFromPriced(DIAGNOSIS)}
              totalCents={DIAGNOSIS.totalCents}
              title="NemaGo diagnosis visit"
              badge={null}
            />
            {t < 14 ? (
              <div className="btn btn-primary">Pay {formatCents(DIAGNOSIS.totalCents)}</div>
            ) : (
              <div className="notice notice-success">Payment received</div>
            )}
          </div>
        ) : (
          <div className="card">
            <span className="demo-badge-big">4-Factor Matching</span>
            <h2 className="pay-title">Matching a verified technician</h2>
            <ul className="demo-factors">
              {(
                [
                  [18.8, "Distance & ETA", "11 minutes away"],
                  [19.6, "Current availability", "On shift now"],
                  [20.4, "ASE skill level", "ASE certified, engine repair"],
                  [21.2, "5-star rating", "★★★★★ 5.0 (sample)"],
                ] as const
              ).map(([at, name, detail]) => (
                <li key={name} className={t >= at ? "on" : ""}>
                  <strong>{name}</strong>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    ) : null;

  return (
    <div className="demo-single">
      <Phone label="Car owner">
        <AppBar who="Car owner" />
        <Screen focus={focus} contentRef={form} page={booking ? "form" : "chooser"} overlay={overlay}>
          <div className="demo-pad">
            {booking ? (
              <DiagnosisBooking vehicles={[]} fromTriage={false} initialVehicleId={null} />
            ) : (
              <BookingChooser />
            )}
          </div>
        </Screen>
      </Phone>
      <Highlights
        title="Path B: Something Is Wrong"
        items={[
          [t >= 5.8, "Consent checkbox"],
          [t >= 7.4, "Issue photo"],
          [t >= 11.4, "$115 checkout: $35 dispatch + $80 diagnosis"],
          [t >= 15, "4-Factor Matching"],
        ]}
      />
    </div>
  );
}

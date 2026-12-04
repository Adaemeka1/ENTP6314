import { DIAGNOSTIC_FEE_CENTS, DISPATCH_FEE_CENTS, formatCents } from "@/lib/fees";
import { SERVICE_AREA } from "@/lib/siteInfo";
import { WARRANTY_NOTICE } from "@/lib/warranty";

// The accordion uses the browser's own <details>, so it works with a keyboard and
// screen readers without any script.
const QUESTIONS: { q: string; a: React.ReactNode }[] = [
  {
    q: "How does pricing work if the technician finds another issue?",
    a: (
      <>
        <p>
          On a diagnosis visit (Path B) you pay {formatCents(DISPATCH_FEE_CENTS + DIAGNOSTIC_FEE_CENTS)} up front: the{" "}
          {formatCents(DISPATCH_FEE_CENTS)} dispatch fee and the {formatCents(DIAGNOSTIC_FEE_CENTS)} diagnosis. If a repair
          is needed, your technician sends a quote with photo proof and a proposed time. This is our approval gate.
        </p>
        <p>
          You see parts + labor − your {formatCents(DIAGNOSTIC_FEE_CENTS)} diagnostic credit = the balance due. You approve
          the photo-backed quote before work starts, and pay the net balance in the app once your technician finishes the
          repair. If you decline, the job simply closes.
        </p>
        <p>
          A fixed-price service (Path A) keeps its locked price. A different problem is booked as its own diagnosis visit.
        </p>
      </>
    ),
  },
  {
    q: "What warranty comes with my repair?",
    a: <p>{WARRANTY_NOTICE}</p>,
  },
  {
    q: "How are NemaGo technicians vetted?",
    a: (
      <>
        <p>
          A technician sees no jobs until our team has verified them: driver&rsquo;s license and photo ID, ASE
          certification, insurance and a background check.
        </p>
        <p>
          After each completed job, car owners can rate their technician from 1 to 5 stars. (In this demo, the star ratings
          shown while matching and tracking are 5-star sample values.)
        </p>
      </>
    ),
  },
  {
    q: "Where does NemaGo operate?",
    a: <p>{SERVICE_AREA}.</p>,
  },
];

export function Faq() {
  return (
    <div className="faq">
      {QUESTIONS.map(({ q, a }) => (
        <details key={q} className="faq-item">
          <summary>{q}</summary>
          <div className="faq-answer">{a}</div>
        </details>
      ))}
    </div>
  );
}

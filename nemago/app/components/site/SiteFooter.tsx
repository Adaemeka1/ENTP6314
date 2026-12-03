import Link from "next/link";
import { SAMPLE_HOURS, SERVICE_AREA } from "@/lib/siteInfo";
import { LABOR_WARRANTY_BADGE, WARRANTY_NOTICE } from "@/lib/warranty";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <section>
          <h2>Service area</h2>
          <p>{SERVICE_AREA}.</p>
        </section>
        <section>
          <h2>Hours</h2>
          {SAMPLE_HOURS.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p className="footer-note">Sample hours, to be confirmed.</p>
        </section>
        <section>
          <h2>{LABOR_WARRANTY_BADGE}</h2>
          <p>{WARRANTY_NOTICE}</p>
        </section>
      </div>
      <div className="site-footer-bottom">
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <span>© NemaGo. Demo: payments run in test mode and no real money is charged.</span>
      </div>
    </footer>
  );
}

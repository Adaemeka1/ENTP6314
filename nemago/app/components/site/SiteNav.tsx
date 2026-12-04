import Link from "next/link";
import { Logo } from "@/components/AuthCard";

// The storefront's sticky top bar. "For Technicians" opens sign-in. "Request a Technician"
// goes to the booking screen; signed-out visitors are asked to sign in first and then land there.
export function SiteNav() {
  return (
    <header className="site-nav">
      <div className="site-nav-inner">
        <Logo />
        <nav className="site-links" aria-label="On this page">
          <Link href="/#how-it-works">How It Works</Link>
          <Link href="/#services">Services &amp; Pricing</Link>
          <Link href="/#faq">FAQ</Link>
        </nav>
        <div className="site-actions">
          <Link href="/login" className="btn btn-ghost site-btn">
            For Technicians
          </Link>
          <Link href="/driver/request" className="btn btn-primary site-btn">
            Request a Technician
          </Link>
        </div>
      </div>
    </header>
  );
}

import Link from "next/link";
import { Faq } from "@/components/site/Faq";
import { PathIcon, PhotoCheckIcon, PinIcon } from "@/components/site/Icons";
import { ServiceCards } from "@/components/site/ServiceCards";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { HERO_IMAGE_URL, SERVICE_AREA } from "@/lib/siteInfo";
import { LABOR_WARRANTY_BADGE } from "@/lib/warranty";

const STEPS = [
  {
    title: "Pick Path A or Path B",
    text: "Path A, I Know What I Need: a fixed price for routine service. Path B, Something Is Wrong: an on-site diagnosis.",
    Icon: PathIcon,
  },
  {
    title: "Track Your Verified Technician Live",
    text: "Watch your technician head your way on the map, with their ETA and details.",
    Icon: PinIcon,
  },
  {
    title: "Approve Photo Proof Before Any Price Change",
    text: "Any repair beyond your booking comes with a photo and a clear total. You approve or decline.",
    Icon: PhotoCheckIcon,
  },
];

// The public storefront shown at "/" to visitors who aren't signed in.
export function Landing() {
  return (
    <div className="site">
      <SiteNav />
      <main>
        <section className="hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={HERO_IMAGE_URL} alt="A technician working on a car engine with the hood open" className="hero-image" fetchPriority="high" />
          <div className="hero-shade" aria-hidden="true" />
          <div className="hero-content">
            <p className="hero-kicker">Mobile car service in {SERVICE_AREA}</p>
            <h1>A verified technician, right where your car is parked.</h1>
            <p className="hero-sub">Routine service or an on-site diagnosis in your driveway, with the price shown before you pay.</p>
            <Link href="/driver/request" className="btn btn-primary hero-cta">
              Book a Technician
            </Link>
            <ul className="hero-badges">
              <li>ASE-Certified Technicians</li>
              <li>Upfront Locked Pricing</li>
              <li>{LABOR_WARRANTY_BADGE}</li>
              <li>Manufacturer-Warrantied Parts</li>
            </ul>
          </div>
        </section>

        <section id="how-it-works" className="site-section">
          <h2>How NemaGo Works</h2>
          <ol className="how-strip">
            {STEPS.map(({ title, text, Icon }, i) => (
              <li key={title} className="how-step">
                <span className="how-icon">
                  <Icon />
                </span>
                <span className="how-number">Step {i + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <p className="tour-link">
            <Link href="/demo">▶ Watch 2-Min App Tour</Link>
          </p>
        </section>

        <section id="services" className="site-section">
          <h2>Services &amp; Pricing</h2>
          <p className="muted">
            Sample starting prices. Your exact price depends on your vehicle&rsquo;s tier and is locked before you pay.
          </p>
          <ServiceCards />
        </section>

        <section id="faq" className="site-section">
          <h2>Frequently asked questions</h2>
          <Faq />
        </section>

        <section className="site-section site-cta">
          <h2>Car trouble? We come to you.</h2>
          <Link href="/driver/request" className="btn btn-primary hero-cta">
            Book a Technician
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

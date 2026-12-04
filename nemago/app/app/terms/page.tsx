import { LegalPage } from "@/components/site/LegalPage";
import { SERVICE_AREA } from "@/lib/siteInfo";
import { WARRANTY_NOTICE } from "@/lib/warranty";

export const metadata = { title: "Terms · NemaGo" };

export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <h2>The service</h2>
      <p>NemaGo connects car owners with verified mobile technicians in {SERVICE_AREA}. This is a demo: payments run in test mode.</p>
      <h2>Booking and payment</h2>
      <p>
        Your booking is paid when you make it. You can cancel for a full refund until your technician arrives. A repair
        quoted after a diagnosis only goes ahead if you approve it, and you pay its balance once the repair is
        finished.
      </p>
      <h2>Warranty</h2>
      <p>{WARRANTY_NOTICE}</p>
    </LegalPage>
  );
}

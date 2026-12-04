import { LegalPage } from "@/components/site/LegalPage";

export const metadata = { title: "Privacy · NemaGo" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy">
      <h2>What we keep</h2>
      <ul>
        <li>Your account details and the role you chose (car owner or technician).</li>
        <li>Vehicles you save, and your job requests, including the service address.</li>
        <li>Ratings and reviews you leave, and payment record numbers. Card details are held by Stripe, not by us.</li>
      </ul>
      <h2>Your issue photo</h2>
      <p>
        Only uploaded if you tick the consent box. It is kept privately, shown to technicians who can see your job, and
        deleted automatically when the job closes.
      </p>
      <h2>Location</h2>
      <p>We do not store GPS locations. The live map in this demo is simulated.</p>
    </LegalPage>
  );
}

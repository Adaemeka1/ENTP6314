import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { firstName, requireProfile } from "@/lib/profile";

export const metadata = { title: "Home · NemaGo" };

export default async function DriverHome({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>;
}) {
  const { user, profile } = await requireProfile();
  if (profile.role !== "driver") redirect("/");

  return (
    <AppShell passwordUpdated={(await searchParams).password === "updated"}>
      <h1>Hi {firstName(profile, user.email)} 👋</h1>
      <p className="muted">What’s going on with your car?</p>

      <Link href="/driver/request" className="card card-link">
        <strong>Request a technician</strong>
        <p className="muted">Pay securely, send your problem to verified technicians, and watch for a match.</p>
      </Link>
      <Link href="/driver/chat" className="card card-link">
        <strong>Ask the Car Helper</strong>
        <p className="muted">Type what&rsquo;s wrong and get a plain-English answer.</p>
      </Link>

      <Link href="/driver/triage" className="card card-link">
        <strong>Report a car problem</strong>
        <p className="muted">
          Add a photo, pick a warning light or symptom, and get a plain-English triage and safety call.
        </p>
      </Link>
      <Link href="/driver/vehicles" className="card card-link">
        <strong>My vehicles</strong>
        <p className="muted">Save your car (year, make, model and mileage) so every request starts faster.</p>
      </Link>
    </AppShell>
  );
}

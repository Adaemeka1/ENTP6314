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

      <Link href="/driver/request" className="card card-link card-featured">
        <strong>Request a technician</strong>
        <p>
          Book a fixed-price service or an on-site diagnosis, add a photo of the problem, and track your verified
          technician.
        </p>
        <span className="featured-cta">Book now →</span>
      </Link>
      <Link href="/driver/vehicles" className="card card-link">
        <strong>My vehicles</strong>
        <p className="muted">Save your car (year, make, model and mileage) so every request starts faster.</p>
      </Link>
    </AppShell>
  );
}

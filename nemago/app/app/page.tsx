import { redirect } from "next/navigation";
import { Landing } from "@/components/site/Landing";
import { requireProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "NemaGo · A verified technician at your car" };

// The front door. Visitors who aren't signed in see the public storefront.
// Signed-in people are sent straight to their own home screen.
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return <Landing />;

  const { profile } = await requireProfile();
  const suffix = (await searchParams).password === "updated" ? "?password=updated" : "";
  redirect(profile.role === "mechanic" ? `/mechanic${suffix}` : `/driver${suffix}`);
}

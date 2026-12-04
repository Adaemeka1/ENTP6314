import type { Metadata } from "next";
import { DemoTour } from "@/components/demo/DemoTour";

export const metadata: Metadata = {
  title: "NemaGo · App tour",
  description: "A self-playing walkthrough of the NemaGo app, with sample data.",
};

// The self-playing walkthrough for pitch videos. It is public, uses the real screen
// components with made-up sample data, and never reads or writes the database.
export default function DemoPage() {
  return <DemoTour />;
}

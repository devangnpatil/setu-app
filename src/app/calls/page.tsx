import type { Metadata } from "next";
import { SectionPage } from "@/components/section-page";

export const metadata: Metadata = { title: "Calls" };
export const instant = false;

export default function CallsPage() {
  return (
    <SectionPage
      title="Calls"
      description="Start or revisit voice and video calls with your community."
      icon="calls"
    />
  );
}

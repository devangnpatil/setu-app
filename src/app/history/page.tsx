import type { Metadata } from "next";
import { SectionPage } from "@/components/section-page";

export const metadata: Metadata = { title: "History" };
export const instant = false;

export default function HistoryPage() {
  return (
    <SectionPage
      title="History"
      description="Return to recent activity, conversations, and viewed posts."
      icon="history"
    />
  );
}

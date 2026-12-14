import type { Metadata } from "next";
import { SectionPage } from "@/components/section-page";

export const metadata: Metadata = { title: "Notification" };
export const instant = false;

export default function NotificationPage() {
  return (
    <SectionPage
      title="Notification"
      description="Stay up to date with activity across your Setu community."
      icon="notification"
    />
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { NavIcon } from "@/components/icons";
import { NotificationList } from "@/components/notification-list";

export const metadata: Metadata = { title: "Notification" };
export const instant = false;

export default async function NotificationPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AppShell>
      <div className="content-column">
        <section className="section-hero">
          <div className="section-icon">
            <NavIcon name="notification" size={30} />
          </div>
          <div>
            <p className="eyebrow">Setu</p>
            <h1>Notifications</h1>
            <p className="muted">
              Stay up to date with activity across your Setu community.
            </p>
          </div>
        </section>
        <NotificationList />
      </div>
    </AppShell>
  );
}

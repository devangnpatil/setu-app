import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { CallView } from "@/components/call-view";
import { NavIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Calls" };
export const instant = false;

export default async function CallsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AppShell>
      <div className="content-column">
        <section className="section-hero">
          <div className="section-icon">
            <NavIcon name="calls" size={30} />
          </div>
          <div>
            <p className="eyebrow">Setu</p>
            <h1>Calls</h1>
            <p className="muted">
              Start or revisit voice and video calls with your community.
            </p>
          </div>
        </section>
        <CallView />
      </div>
    </AppShell>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { FollowList } from "@/components/follow-list";

export const metadata: Metadata = { title: "Follow" };
export const instant = false;

export default async function FollowPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AppShell>
      <FollowList />
    </AppShell>
  );
}

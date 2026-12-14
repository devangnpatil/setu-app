import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { Feed } from "@/components/feed";

export const metadata: Metadata = { title: "Home" };
export const instant = false;

export default async function HomePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AppShell>
      <Feed />
    </AppShell>
  );
}


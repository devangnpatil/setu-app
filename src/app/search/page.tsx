import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { SearchUsers } from "@/components/search-users";

export const metadata: Metadata = { title: "Search" };
export const instant = false;

export default async function SearchPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AppShell>
      <SearchUsers />
    </AppShell>
  );
}


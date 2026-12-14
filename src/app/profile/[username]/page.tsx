import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { ProfileView } from "@/components/profile-view";

export const metadata: Metadata = { title: "Profile" };
export const instant = false;

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { username } = await params;

  return (
    <AppShell>
      <ProfileView username={username} />
    </AppShell>
  );
}

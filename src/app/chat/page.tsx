import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { ChatView } from "@/components/chat-view";

export const metadata: Metadata = { title: "Chat" };
export const instant = false;

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ user?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { user } = await searchParams;

  return (
    <AppShell>
      <ChatView initialUsername={user} />
    </AppShell>
  );
}

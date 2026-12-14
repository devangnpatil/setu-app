import { redirect } from "next/navigation";
import { auth } from "@/auth";

export const instant = false;

export default async function ProfileRedirectPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  redirect(`/profile/${session.user.username}`);
}

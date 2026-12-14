import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { AppShell } from "@/components/app-shell";
import { EditProfile } from "@/components/edit-profile";
import type { UserDocument } from "@/lib/types";
import { ObjectId } from "mongodb";

export const metadata: Metadata = { title: "Edit profile" };
export const instant = false;

export default async function EditProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const db = await getDb();
  const user = await db.collection<UserDocument>("users").findOne({
    _id: new ObjectId(session.user.id),
  });
  if (!user) redirect("/login");

  return (
    <AppShell>
      <EditProfile
        initialUsername={user.username}
        initialDisplayName={user.displayName}
        initialBio={user.bio ?? ""}
        initialLocation={user.location ?? ""}
        initialWebsite={user.website ?? ""}
        initialWorkExperience={user.workExperience ?? ""}
        initialBirthdate={user.birthdate ?? ""}
      />
    </AppShell>
  );
}

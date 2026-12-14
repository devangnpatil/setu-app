import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { NavIcon } from "@/components/icons";

type IconName =
  | "notification"
  | "follow"
  | "chat"
  | "calls"
  | "history"
  | "articles";

export async function SectionPage({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: IconName;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AppShell>
      <div className="content-column">
        <section className="section-hero">
          <div className="section-icon">
            <NavIcon name={icon} size={30} />
          </div>
          <div>
            <p className="eyebrow">Setu</p>
            <h1>{title}</h1>
            <p className="muted">{description}</p>
          </div>
        </section>
        <div className="empty-state">
          <h2>Nothing here yet</h2>
          <p>This section is ready for your next Setu feature.</p>
        </div>
      </div>
    </AppShell>
  );
}

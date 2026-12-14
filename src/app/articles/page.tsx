import type { Metadata } from "next";
import { SectionPage } from "@/components/section-page";

export const metadata: Metadata = { title: "Articles" };
export const instant = false;

export default function ArticlesPage() {
  return (
    <SectionPage
      title="Articles"
      description="Longer reads and stories from people in your community."
      icon="articles"
    />
  );
}

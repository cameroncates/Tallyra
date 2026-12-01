import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Your currency, profile and preferences."
      />
      <EmptyState
        icon={Settings}
        title="Settings are on the way"
        description="Soon you'll be able to change your currency, fiscal year and profile here."
      />
    </>
  );
}

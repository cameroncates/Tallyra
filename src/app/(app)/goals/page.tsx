import type { Metadata } from "next";
import { Target } from "lucide-react";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Goals" };

export default function GoalsPage() {
  return (
    <>
      <PageHeader
        title="Goals"
        description="What you're saving for, and how close you are."
      />
      <EmptyState
        icon={Target}
        title="No goals yet"
        description="Set a goal with a target date to see how much to save each month and how long is left."
      />
    </>
  );
}

import type { Metadata } from "next";
import { ChartColumn } from "lucide-react";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Where your money went over any period."
      />
      <EmptyState
        icon={ChartColumn}
        title="No reports yet"
        description="Reports build themselves from your expenses, for any range such as a full tax year."
      />
    </>
  );
}

import type { Metadata } from "next";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Expenses" };

export default function ExpensesPage() {
  return (
    <>
      <PageHeader
        title="Expenses"
        description="Everything you spend, month by month."
      />
      <EmptyState
        icon={ReceiptText}
        title="No expenses yet"
        description="Log rent, bills and everyday spending. Recurring expenses will fill in each new month automatically."
      />
    </>
  );
}

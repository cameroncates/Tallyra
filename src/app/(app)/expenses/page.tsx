import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpenseMonth } from "@/modules/expenses/ui/expense-month";
import { ExpenseMonthSkeleton } from "@/modules/expenses/ui/expense-month-skeleton";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Expenses" };

export default function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  return (
    <>
      <PageHeader
        title="Expenses"
        description="Everything you spend, month by month."
      />
      <Suspense fallback={<ExpenseMonthSkeleton />}>
        <ExpenseMonth searchParams={searchParams} />
      </Suspense>
    </>
  );
}

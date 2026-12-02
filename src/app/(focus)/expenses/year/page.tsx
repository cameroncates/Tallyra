import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpenseYear } from "@/modules/expenses/ui/year/expense-year";
import { ExpenseYearSkeleton } from "@/modules/expenses/ui/year/expense-year-skeleton";

export const metadata: Metadata = { title: "Year overview" };

export default function ExpenseYearPage({
  searchParams,
}: PageProps<"/expenses/year">) {
  return (
    <Suspense fallback={<ExpenseYearSkeleton />}>
      <ExpenseYear searchParams={searchParams} />
    </Suspense>
  );
}

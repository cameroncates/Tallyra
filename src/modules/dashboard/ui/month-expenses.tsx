import { ReceiptText } from "lucide-react";
import type { DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import { Card, CardLink } from "@/shared/ui/card";
import type { ExpensePreview } from "../domain/dashboard-summary";

interface MonthExpensesProps {
  expenses: readonly ExpensePreview[];
  money: MoneyFormatter;
  dates: DateFormatter;
}

export function MonthExpenses({ expenses, money, dates }: MonthExpensesProps) {
  return (
    <Card
      title="This month"
      action={<CardLink href="/expenses">See all</CardLink>}
    >
      {expenses.length === 0 ? (
        <p className="text-muted px-6 pb-6 text-[15px]">
          No expenses logged this month yet.
        </p>
      ) : (
        <ul className="pb-2">
          {expenses.map((expense) => (
            <li
              key={expense.id}
              className="border-surface-muted flex items-center gap-3.5 border-t px-6 py-3"
            >
              <span className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-xl">
                <ReceiptText className="size-5" aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] font-semibold">
                  {expense.title}
                </span>
                <span className="text-muted truncate text-[13px]">
                  {expense.categoryName}
                  {expense.isRecurring ? " · Recurring" : ""} ·{" "}
                  {dates.formatShort(expense.date)}
                </span>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  expense.isPaid
                    ? "bg-accent-soft text-accent"
                    : "bg-attention-soft text-attention"
                }`}
              >
                {expense.isPaid ? "Paid" : "Unpaid"}
              </span>
              <span className="w-24 text-right font-semibold tabular-nums">
                {money.format(expense.amountMinor)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

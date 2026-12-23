import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import { incomeStatus, type Income, type IncomeStatus } from "../domain/income";

/** "Received", "Received Dec 15", "Expected in 5 days" or "Late". */
export function incomeStatusLabel(
  status: IncomeStatus,
  dates: DateFormatter,
): string {
  switch (status.kind) {
    case "received":
      return status.receivedOn
        ? `Received ${dates.formatShort(status.receivedOn)}`
        : "Received";
    case "expected":
      return status.daysLeft === 0
        ? "Expected today"
        : status.daysLeft === 1
          ? "Expected tomorrow"
          : `Expected in ${status.daysLeft} days`;
    case "late":
      return "Late";
  }
}

/** Teal once it's in, grey while it's on its way, amber when it's late. */
export const INCOME_STATUS_PILL_CLASS_NAMES: Readonly<
  Record<IncomeStatus["kind"], string>
> = {
  received: "bg-accent-soft text-accent",
  expected: "bg-surface-muted text-ink-soft",
  late: "bg-attention-soft text-attention",
};

/**
 * Where an entry stands in a few words, for a single line: "Received Dec 15" (the day it
 * came), "Expected Dec 28" or "Late · Dec 20". `late` asks for the attention colour.
 */
export function incomeStatusLine(
  income: Income,
  today: CalendarDate,
  dates: DateFormatter,
): { text: string; late: boolean } {
  const status = incomeStatus(income, today);
  const expectedOn = dates.formatShort(income.date);
  switch (status.kind) {
    case "received":
      return {
        text: `Received ${dates.formatShort(income.receivedOn ?? income.date)}`,
        late: false,
      };
    case "late":
      return { text: `Late · ${expectedOn}`, late: true };
    case "expected":
      return { text: `Expected ${expectedOn}`, late: false };
  }
}

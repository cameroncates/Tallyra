import type { MoneyFormatter } from "@/shared/lib/money";
import { Card } from "@/shared/ui/card";
import { toCategoryBars } from "../domain/calculations";
import type { CategorySpend } from "../domain/dashboard-summary";

interface CategoryBreakdownProps {
  categories: readonly CategorySpend[];
  money: MoneyFormatter;
}

export function CategoryBreakdown({
  categories,
  money,
}: CategoryBreakdownProps) {
  const bars = toCategoryBars(categories);

  return (
    <Card title="Where it went">
      {bars.length === 0 ? (
        <p className="text-muted px-6 pb-6 text-[15px]">
          Your spending by category will show up here.
        </p>
      ) : (
        <ul className="flex flex-col gap-3.5 px-6 pt-1 pb-6">
          {bars.map((bar) => (
            <li key={bar.categoryName} className="flex flex-col gap-1.5">
              <div className="flex justify-between text-sm">
                <span>{bar.categoryName}</span>
                <span className="font-semibold tabular-nums">
                  {money.format(bar.amountMinor)}
                </span>
              </div>
              <div
                className="bg-surface-muted h-2 rounded-full"
                aria-hidden="true"
              >
                <div
                  className="bg-accent h-full rounded-full"
                  style={{ width: `${bar.widthPercent}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

import type { MoneyFormatter } from "@/shared/lib/money";
import { Card, CardLink } from "@/shared/ui/card";
import { ProgressBar } from "@/shared/ui/progress-bar";
import { calculatePercent } from "../domain/calculations";
import type {
  CountdownGoalPreview,
  GoalPreview,
  SavingsGoalPreview,
} from "../domain/dashboard-summary";

export function describeDaysLeft(daysLeft: number): string {
  if (daysLeft < 0) return "Target date passed";
  if (daysLeft === 0) return "Today";
  return daysLeft === 1 ? "1 day left" : `${daysLeft} days left`;
}

function SavingsGoalItem({
  goal,
  money,
}: {
  goal: SavingsGoalPreview;
  money: MoneyFormatter;
}) {
  const percent = calculatePercent(goal.savedMinor, goal.targetMinor);

  return (
    <li className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-semibold">{goal.name}</span>
        <span className="text-muted text-[13px]">
          {describeDaysLeft(goal.daysLeft)}
        </span>
      </div>
      <ProgressBar
        percent={percent}
        label={`${goal.name} progress`}
        size="medium"
      />
      <div className="text-muted flex flex-wrap justify-between gap-x-3 text-[13px] tabular-nums">
        <span>
          <strong className="text-ink">
            {money.formatShort(goal.savedMinor)}
          </strong>{" "}
          of {money.formatShort(goal.targetMinor)} · {percent}%
        </span>
        {goal.requiredPerMonthMinor > 0 ? (
          <span>Save {money.formatShort(goal.requiredPerMonthMinor)}/mo</span>
        ) : null}
      </div>
    </li>
  );
}

function CountdownGoalItem({ goal }: { goal: CountdownGoalPreview }) {
  return (
    <li className="bg-attention-soft flex items-center gap-3.5 rounded-2xl px-4 py-3.5">
      <span className="text-attention flex w-14 shrink-0 flex-col items-center">
        <span className="font-display text-[26px] leading-none font-bold tabular-nums">
          {Math.max(0, goal.daysLeft)}
        </span>
        <span className="text-xs font-semibold">
          {goal.daysLeft === 1 ? "day" : "days"}
        </span>
      </span>
      <span className="text-[15px] font-semibold">{goal.name}</span>
    </li>
  );
}

interface GoalsOverviewProps {
  goals: readonly GoalPreview[];
  money: MoneyFormatter;
}

export function GoalsOverview({ goals, money }: GoalsOverviewProps) {
  return (
    <Card title="Goals" action={<CardLink href="/goals">View all</CardLink>}>
      {goals.length === 0 ? (
        <p className="text-muted px-6 pb-6 text-[15px]">
          No goals yet. Set one to see your progress and countdown here.
        </p>
      ) : (
        <ul className="flex flex-col gap-5 px-6 pt-1 pb-6">
          {goals.map((goal) =>
            goal.kind === "savings" ? (
              <SavingsGoalItem key={goal.id} goal={goal} money={money} />
            ) : (
              <CountdownGoalItem key={goal.id} goal={goal} />
            ),
          )}
        </ul>
      )}
    </Card>
  );
}

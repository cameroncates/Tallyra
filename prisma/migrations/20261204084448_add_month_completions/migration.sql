-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "carried_from_date" DATE,
ADD COLUMN     "month_completion_id" TEXT;

-- CreateTable
CREATE TABLE "month_completions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "month_completions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "month_completions_user_id_month_key" ON "month_completions"("user_id", "month");

-- CreateIndex
CREATE INDEX "expenses_month_completion_id_idx" ON "expenses"("month_completion_id");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_month_completion_id_fkey" FOREIGN KEY ("month_completion_id") REFERENCES "month_completions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "month_completions" ADD CONSTRAINT "month_completions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A completion names its month by the month's first day.
ALTER TABLE "month_completions"
  ADD CONSTRAINT "month_completions_month_first_of_month" CHECK (EXTRACT(DAY FROM "month") = 1);

-- An expense linked to a completion always remembers the date it was moved from.
ALTER TABLE "expenses"
  ADD CONSTRAINT "expenses_completion_with_carried_date" CHECK (
    "month_completion_id" IS NULL OR "carried_from_date" IS NOT NULL
  );

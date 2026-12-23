-- AlterTable
ALTER TABLE "incomes" ADD COLUMN     "carried_from_date" DATE,
ADD COLUMN     "month_completion_id" TEXT;

-- CreateIndex
CREATE INDEX "incomes_month_completion_id_idx" ON "incomes"("month_completion_id");

-- AddForeignKey
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_month_completion_id_fkey" FOREIGN KEY ("month_completion_id") REFERENCES "month_completions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- An income linked to a completion always remembers the date it was moved from.
ALTER TABLE "incomes"
  ADD CONSTRAINT "incomes_completion_with_carried_date" CHECK (
    "month_completion_id" IS NULL OR "carried_from_date" IS NOT NULL
  );

-- Each expense and income records the month it counts in, so completing a month can
-- carry an entry over without rewriting its date.

ALTER TABLE "expenses" ADD COLUMN "month" DATE;
ALTER TABLE "incomes" ADD COLUMN "month" DATE;

-- Until now an entry counted in its date's month, and carrying it over moved its date
-- into the next month while remembering the old one. So it counts where its date is
-- now, and gets back the date it had before the move.
UPDATE "expenses" SET "month" = date_trunc('month', "date")::date;
UPDATE "expenses" SET "date" = "carried_from_date" WHERE "carried_from_date" IS NOT NULL;
UPDATE "incomes" SET "month" = date_trunc('month', "date")::date;
UPDATE "incomes" SET "date" = "carried_from_date" WHERE "carried_from_date" IS NOT NULL;

ALTER TABLE "expenses" ALTER COLUMN "month" SET NOT NULL;
ALTER TABLE "incomes" ALTER COLUMN "month" SET NOT NULL;

-- The date now stays put, so there's nothing left to remember.
ALTER TABLE "expenses" DROP CONSTRAINT "expenses_completion_with_carried_date";
ALTER TABLE "expenses" DROP COLUMN "carried_from_date";
ALTER TABLE "incomes" DROP CONSTRAINT "incomes_completion_with_carried_date";
ALTER TABLE "incomes" DROP COLUMN "carried_from_date";

-- CreateIndex
CREATE INDEX "expenses_user_id_month_idx" ON "expenses"("user_id", "month");
CREATE INDEX "incomes_user_id_month_idx" ON "incomes"("user_id", "month");

-- A month is stored as its first day, and an entry never counts before its own date.
ALTER TABLE "expenses"
  ADD CONSTRAINT "expenses_month_first_of_month" CHECK (EXTRACT(DAY FROM "month") = 1),
  ADD CONSTRAINT "expenses_month_not_before_date" CHECK ("month" >= date_trunc('month', "date"));
ALTER TABLE "incomes"
  ADD CONSTRAINT "incomes_month_first_of_month" CHECK (EXTRACT(DAY FROM "month") = 1),
  ADD CONSTRAINT "incomes_month_not_before_date" CHECK ("month" >= date_trunc('month', "date"));

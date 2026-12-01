-- Invariants Prisma's schema language can't express. The database rejects bad data
-- even if a bug slips past application validation.
ALTER TABLE "expenses"
  ADD CONSTRAINT "expenses_amount_minor_positive" CHECK ("amount_minor" > 0),
  ADD CONSTRAINT "expenses_recurring_period_with_bill" CHECK (
    ("recurring_expense_id" IS NULL) OR ("recurring_period" IS NOT NULL)
  ),
  ADD CONSTRAINT "expenses_recurring_period_first_of_month" CHECK (
    "recurring_period" IS NULL OR EXTRACT(DAY FROM "recurring_period") = 1
  );

ALTER TABLE "recurring_expenses"
  ADD CONSTRAINT "recurring_expenses_amount_minor_positive" CHECK ("amount_minor" > 0),
  ADD CONSTRAINT "recurring_expenses_day_of_month_range" CHECK ("day_of_month" BETWEEN 1 AND 31),
  ADD CONSTRAINT "recurring_expenses_starts_on_first_of_month" CHECK (EXTRACT(DAY FROM "starts_on") = 1),
  ADD CONSTRAINT "recurring_expenses_ends_on_first_of_month" CHECK (
    "ends_on" IS NULL OR EXTRACT(DAY FROM "ends_on") = 1
  ),
  ADD CONSTRAINT "recurring_expenses_ends_after_start" CHECK (
    "ends_on" IS NULL OR "ends_on" >= "starts_on"
  );

ALTER TABLE "users"
  ADD CONSTRAINT "users_currency_iso_4217" CHECK ("currency" ~ '^[A-Z]{3}$');

-- CreateTable
CREATE TABLE "incomes" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "date" DATE NOT NULL,
    "received_on" DATE,
    "note" VARCHAR(500),
    "recurring_income_id" TEXT,
    "recurring_period" DATE,
    "deletion_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "incomes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recurring_incomes" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "day_of_month" SMALLINT NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "note" VARCHAR(500),
    "ended_by_deletion_id" TEXT,
    "previous_ends_on" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recurring_incomes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "incomes_user_id_date_idx" ON "incomes"("user_id", "date");

-- CreateIndex
CREATE INDEX "incomes_deletion_id_idx" ON "incomes"("deletion_id");

-- CreateIndex
CREATE UNIQUE INDEX "incomes_recurring_income_id_recurring_period_key" ON "incomes"("recurring_income_id", "recurring_period");

-- CreateIndex
CREATE INDEX "recurring_incomes_user_id_idx" ON "recurring_incomes"("user_id");

-- CreateIndex
CREATE INDEX "recurring_incomes_ended_by_deletion_id_idx" ON "recurring_incomes"("ended_by_deletion_id");

-- AddForeignKey
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_recurring_income_id_fkey" FOREIGN KEY ("recurring_income_id") REFERENCES "recurring_incomes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_incomes" ADD CONSTRAINT "recurring_incomes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Amounts are always positive, like an expense's.
ALTER TABLE "incomes"
  ADD CONSTRAINT "incomes_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "recurring_incomes"
  ADD CONSTRAINT "recurring_incomes_amount_positive" CHECK ("amount_minor" > 0);

-- A recurring income falls on a real day of the month.
ALTER TABLE "recurring_incomes"
  ADD CONSTRAINT "recurring_incomes_day_of_month_range" CHECK ("day_of_month" BETWEEN 1 AND 31);

-- A month of a recurring income always says which month it was generated for.
ALTER TABLE "incomes"
  ADD CONSTRAINT "incomes_recurring_period_set" CHECK (("recurring_income_id" IS NULL) OR ("recurring_period" IS NOT NULL));

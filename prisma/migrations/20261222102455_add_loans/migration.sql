-- CreateTable
CREATE TABLE "loans" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "person" VARCHAR(80) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "lent_on" DATE NOT NULL,
    "back_by" DATE,
    "note" VARCHAR(500),
    "written_off_on" DATE,
    "written_off_minor" BIGINT,
    "write_off_expense_id" TEXT,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_repayments" (
    "id" TEXT NOT NULL,
    "loan_id" TEXT NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "paid_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loan_repayments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "loans_write_off_expense_id_key" ON "loans"("write_off_expense_id");

-- CreateIndex
CREATE INDEX "loans_user_id_lent_on_idx" ON "loans"("user_id", "lent_on");

-- CreateIndex
CREATE INDEX "loan_repayments_loan_id_idx" ON "loan_repayments"("loan_id");

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_write_off_expense_id_fkey" FOREIGN KEY ("write_off_expense_id") REFERENCES "expenses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_repayments" ADD CONSTRAINT "loan_repayments_loan_id_fkey" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Amounts are always positive, like an expense's.
ALTER TABLE "loans"
  ADD CONSTRAINT "loans_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "loan_repayments"
  ADD CONSTRAINT "loan_repayments_amount_positive" CHECK ("amount_minor" > 0);

-- A loan can't be due back before it was lent.
ALTER TABLE "loans"
  ADD CONSTRAINT "loans_back_by_after_lent_on" CHECK ("back_by" IS NULL OR "back_by" >= "lent_on");

-- A write-off always records both when it happened and how much it was.
ALTER TABLE "loans"
  ADD CONSTRAINT "loans_write_off_complete" CHECK (
    ("written_off_on" IS NULL AND "written_off_minor" IS NULL)
    OR ("written_off_on" IS NOT NULL AND "written_off_minor" > 0)
  );

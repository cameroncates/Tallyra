-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "deletion_id" TEXT;

-- AlterTable
ALTER TABLE "recurring_expenses" ADD COLUMN     "deletion_id" TEXT;

-- CreateTable
CREATE TABLE "expense_deletions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "deleted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_recurring_expense_id" TEXT,
    "previous_ends_on" DATE,

    CONSTRAINT "expense_deletions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "expense_deletions_user_id_deleted_at_idx" ON "expense_deletions"("user_id", "deleted_at");

-- CreateIndex
CREATE INDEX "expenses_deletion_id_idx" ON "expenses"("deletion_id");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_deletion_id_fkey" FOREIGN KEY ("deletion_id") REFERENCES "expense_deletions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_expenses" ADD CONSTRAINT "recurring_expenses_deletion_id_fkey" FOREIGN KEY ("deletion_id") REFERENCES "expense_deletions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_deletions" ADD CONSTRAINT "expense_deletions_ended_recurring_expense_id_fkey" FOREIGN KEY ("ended_recurring_expense_id") REFERENCES "recurring_expenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_deletions" ADD CONSTRAINT "expense_deletions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

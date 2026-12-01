-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "expense_category" ADD VALUE 'family';
ALTER TYPE "expense_category" ADD VALUE 'fitness';
ALTER TYPE "expense_category" ADD VALUE 'education';
ALTER TYPE "expense_category" ADD VALUE 'childcare';
ALTER TYPE "expense_category" ADD VALUE 'pets';
ALTER TYPE "expense_category" ADD VALUE 'gifts';
ALTER TYPE "expense_category" ADD VALUE 'travel';
ALTER TYPE "expense_category" ADD VALUE 'clothing';
ALTER TYPE "expense_category" ADD VALUE 'personal_care';
ALTER TYPE "expense_category" ADD VALUE 'entertainment';
ALTER TYPE "expense_category" ADD VALUE 'taxes';

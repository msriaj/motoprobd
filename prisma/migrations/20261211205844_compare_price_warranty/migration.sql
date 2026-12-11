-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "comparePrice" DECIMAL(12,2),
ADD COLUMN     "warrantyMonths" INTEGER NOT NULL DEFAULT 0;

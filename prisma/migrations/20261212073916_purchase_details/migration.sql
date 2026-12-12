-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "extraCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "invoiceDate" TIMESTAMP(3),
ADD COLUMN     "supplierRef" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "PurchaseItem" ADD COLUMN     "landedCost" DECIMAL(12,2);

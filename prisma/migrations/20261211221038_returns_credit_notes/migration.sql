-- CreateEnum
CREATE TYPE "SaleKind" AS ENUM ('SALE', 'RETURN');

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'RETURNED';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "refundAmount" DECIMAL(12,2),
ADD COLUMN     "refundMethod" TEXT,
ADD COLUMN     "refundedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "kind" "SaleKind" NOT NULL DEFAULT 'SALE',
ADD COLUMN     "reason" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "returnOfId" TEXT;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_returnOfId_fkey" FOREIGN KEY ("returnOfId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

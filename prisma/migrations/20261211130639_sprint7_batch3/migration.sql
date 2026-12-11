-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('OWNER', 'MANAGER', 'SUPPORT');

-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "role" "AdminRole" NOT NULL DEFAULT 'OWNER';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "courierName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "refundNote" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "refundRef" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "refundedAt" TIMESTAMP(3),
ADD COLUMN     "refundedPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "shippedAt" TIMESTAMP(3),
ADD COLUMN     "trackingNo" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "trackingUrl" TEXT NOT NULL DEFAULT '';

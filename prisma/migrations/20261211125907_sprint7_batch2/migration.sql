-- AlterEnum
ALTER TYPE "TicketType" ADD VALUE 'CANCELLATION';

-- AlterTable
ALTER TABLE "Attachment" ADD COLUMN     "reviewId" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "reminderSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Review" ADD COLUMN     "photoConsentAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Attachment_reviewId_idx" ON "Attachment"("reviewId");

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

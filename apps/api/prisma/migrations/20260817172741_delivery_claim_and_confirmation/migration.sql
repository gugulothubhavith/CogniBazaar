-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "deliveryClaimedAt" TIMESTAMP(3),
ADD COLUMN     "deliveryClaimedById" TEXT,
ADD COLUMN     "deliveryConfirmedAt" TIMESTAMP(3);

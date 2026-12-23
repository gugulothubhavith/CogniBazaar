-- AlterTable
ALTER TABLE "Complaint" ADD COLUMN     "productId" TEXT,
ADD COLUMN     "scope" TEXT NOT NULL DEFAULT 'general';

-- CreateIndex
CREATE INDEX "Complaint_productId_idx" ON "Complaint"("productId");

-- CreateIndex
CREATE INDEX "Complaint_scope_status_idx" ON "Complaint"("scope", "status");

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

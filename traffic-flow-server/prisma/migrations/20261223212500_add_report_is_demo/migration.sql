-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "isDemo" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Report_isDemo_idx" ON "Report"("isDemo");

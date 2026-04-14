-- CreateEnum
CREATE TYPE "FeatureAggregationType" AS ENUM ('SUM', 'MAX', 'LAST');

-- AlterTable
ALTER TABLE "features" ADD COLUMN     "aggregationType" "FeatureAggregationType" NOT NULL DEFAULT 'SUM';

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "dunningAttemptCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pastDueAt" TIMESTAMP(3);

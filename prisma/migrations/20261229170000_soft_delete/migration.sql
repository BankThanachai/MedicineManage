-- Soft delete: the row stays, every screen and balance leaves it out.
ALTER TABLE "Document" ADD COLUMN "deletedAt" TIMESTAMPTZ(3);
ALTER TABLE "StockCheck" ADD COLUMN "deletedAt" TIMESTAMPTZ(3);
ALTER TABLE "Drug" ADD COLUMN "deletedAt" TIMESTAMPTZ(3);
-- a deleted drug gives up its key (NULL), so the same drug can be added again
ALTER TABLE "Drug" ALTER COLUMN "nameKey" DROP NOT NULL;

-- How many of each drug the ward must hold. Empty for drugs added before this existed, until someone fills it in.
ALTER TABLE "Drug" ADD COLUMN "required" INTEGER, ADD CONSTRAINT "Drug_required_check" CHECK ("required" > 0);

-- The required amount as it was on the day of each stock check.
CREATE TABLE "StockCheckDrug" (
    "stockCheckId" INTEGER NOT NULL,
    "drugId" INTEGER NOT NULL,
    "required" INTEGER NOT NULL,

    CONSTRAINT "StockCheckDrug_pkey" PRIMARY KEY ("stockCheckId","drugId")
);
ALTER TABLE "StockCheckDrug" ADD CONSTRAINT "StockCheckDrug_stockCheckId_fkey" FOREIGN KEY ("stockCheckId") REFERENCES "StockCheck"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockCheckDrug" ADD CONSTRAINT "StockCheckDrug_drugId_fkey" FOREIGN KEY ("drugId") REFERENCES "Drug"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

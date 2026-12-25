-- CreateTable
CREATE TABLE "outside_card" (
    "deckId" UUID NOT NULL,
    "cardId" UUID NOT NULL,
    "board" TEXT NOT NULL DEFAULT 'main',
    "quantity" INTEGER NOT NULL,
    "commander" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "outside_card_pkey" PRIMARY KEY ("deckId","cardId","board")
);

-- CreateIndex
CREATE INDEX "outside_card_cardId_idx" ON "outside_card"("cardId");

-- AddForeignKey
ALTER TABLE "outside_card" ADD CONSTRAINT "outside_card_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "deck"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outside_card" ADD CONSTRAINT "outside_card_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Escrito à mão: o Prisma não descreve CHECK.
ALTER TABLE "outside_card" ADD CONSTRAINT "outside_card_quantity_check" CHECK ("quantity" > 0);
ALTER TABLE "outside_card" ADD CONSTRAINT "outside_card_board_check" CHECK ("board" IN ('main', 'side'));
ALTER TABLE "outside_card" ADD CONSTRAINT "outside_card_commander_check" CHECK (NOT "commander" OR "board" = 'main');

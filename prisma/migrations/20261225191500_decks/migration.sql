-- AlterTable
-- Escrito à mão: os decks que já existem recebem o próprio id, para não falhar com nomes repetidos.
ALTER TABLE "deck" ADD COLUMN "nameKey" TEXT;
UPDATE "deck" SET "nameKey" = "id"::text;
ALTER TABLE "deck" ALTER COLUMN "nameKey" SET NOT NULL;

-- AlterTable
ALTER TABLE "allocation" ADD COLUMN "board" TEXT NOT NULL DEFAULT 'main',
ADD COLUMN "commander" BOOLEAN NOT NULL DEFAULT false,
DROP CONSTRAINT "allocation_pkey",
ADD CONSTRAINT "allocation_pkey" PRIMARY KEY ("deckId", "itemId", "board");

-- DropIndex
DROP INDEX "deck_userId_idx";

-- CreateIndex
CREATE UNIQUE INDEX "deck_userId_nameKey_key" ON "deck"("userId", "nameKey");

-- Escrito à mão: o Prisma não descreve CHECK.
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_board_check" CHECK ("board" IN ('main', 'side'));
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_commander_check" CHECK (NOT "commander" OR "board" = 'main');

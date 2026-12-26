-- O Prisma não descreve índices parciais nem INCLUDE. Traz tudo o que a busca só com filtros lê, para
-- ela não percorrer a tabela inteira.
CREATE INDEX "card_english_idx" ON "card"("oracleId")
  INCLUDE ("name", "typeLine", "rarity", "manaValue", "colors", "colorIdentity")
  WHERE "lang" = 'en' AND NOT "replaced";

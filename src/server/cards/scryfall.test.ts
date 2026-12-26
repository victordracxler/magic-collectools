import { describe, expect, it } from "vitest";

import { FORMATS } from "@/lib/decks";

import cards from "../../../tests/support/scryfall-cards.json";

import { parseCard } from "./scryfall";

const parse = (card: object) => parseCard(JSON.stringify(card));

describe("parseCard", () => {
  it("guarda uma carta em português com o nome em inglês e o impresso", () => {
    expect(parse(cards.comum)).toEqual({
      id: "e07f0415-05d1-4d40-a09f-521bed33e7e9",
      oracleId: "c1882cb4-f69e-441e-8871-743ed636cad0",
      lang: "pt",
      name: "Aarakocra Sneak",
      printedName: "Aarakocra Furtivo",
      setCode: "clb",
      setName: "Commander Legends: Battle for Baldur's Gate",
      collectorNumber: "54",
      releasedAt: "2022-06-10",
      rarity: "common",
      typeLine: "Creature — Bird Rogue",
      finishes: ["nonfoil", "foil"],
      imageStatus: "lowres",
      imageUrl: cards.comum.image_uris.normal,
      imageBackUrl: null,
      search: "aarakocra sneak\naarakocra furtivo",
      faces: [
        {
          name: "Aarakocra Furtivo",
          manaCost: "{3}{U}",
          typeLine: "Criatura — Ave Ladino",
          text: cards.comum.printed_text,
          power: "1",
          toughness: "4",
        },
      ],
      legalities: {
        commander: "legal",
        standard: "not_legal",
        pioneer: "not_legal",
        modern: "not_legal",
        legacy: "legal",
        vintage: "legal",
        pauper: "banned",
      },
      colorIdentity: ["U"],
      colors: ["U"],
      manaValue: 4,
    });
  });

  it("guarda a legalidade só nos formatos do app (REQ-DEC-15)", () => {
    expect(cards.comum.legalities).toHaveProperty("brawl");
    expect(Object.keys(parse(cards.comum)!.legalities).sort()).toEqual([...FORMATS].sort());
  });

  it("carta sem cor tem identidade vazia, e a de duas faces, a da carta inteira", () => {
    expect(parse({ ...cards.comum, color_identity: [] })?.colorIdentity).toEqual([]);
    expect(parse(cards.reversivel)?.colorIdentity).toEqual(["G", "U"]);
  });

  it("a cor vem da carta ou, se só as faces a têm, da soma delas (REQ-BUS-02)", () => {
    expect(parse({ ...cards.comum, color_identity: ["U", "R"] })?.colors).toEqual(["U"]);
    // Sem custo e colorida, como Ancestral Vision: a cor não sai dos símbolos.
    expect(parse({ ...cards.comum, mana_cost: "", cmc: 0 })?.colors).toEqual(["U"]);
    const [front, back] = cards.duasFaces.card_faces;
    const faces = (...colors: string[][]) => ({
      ...cards.duasFaces,
      card_faces: [
        { ...front, colors: colors[0] },
        { ...back, colors: colors[1] },
      ],
    });
    expect(parse(faces(["U"], ["R"]))?.colors).toEqual(["R", "U"]);
    expect(parse(faces(["U"], ["U"]))?.colors).toEqual(["U"]);
    expect(parse(faces([], []))?.colors).toEqual([]);
  });

  it("o valor de mana é o da carta e, nas reversíveis, o da primeira face (REQ-BUS-02)", () => {
    expect(parse(cards.reversivel)?.manaValue).toBe(4);
    expect(parse(cards.semImagem)?.manaValue).toBe(0);
    expect(parse({ ...cards.comum, cmc: 0.5 })?.manaValue).toBe(0.5);
  });

  it.each(["legalities", "color_identity", "colors", "cmc"])("recusa uma carta sem %s", (field) => {
    expect(() => parse({ ...cards.comum, [field]: undefined })).toThrow(/sem/);
  });

  it("guarda as duas faces, com nome completo, frente e verso", () => {
    const card = parse(cards.duasFaces);

    expect(card).toMatchObject({
      name: "Delver of Secrets // Insectile Aberration",
      printedName: "Investigador de Segredos // Aberração Insetídea",
      imageUrl: cards.duasFaces.card_faces[0]!.image_uris.normal,
      imageBackUrl: cards.duasFaces.card_faces[1]!.image_uris.normal,
    });
    expect(card?.search).toContain("aberracao insetidea");
    expect(card?.faces).toEqual([
      expect.objectContaining({ name: "Investigador de Segredos", manaCost: "{U}", power: "1" }),
      {
        name: "Aberração Insetídea",
        typeLine: "Criatura — Humano Inseto",
        text: "Voar",
        power: "3",
        toughness: "2",
      },
    ]);
  });

  it("usa a imagem única quando as duas partes estão na mesma face", () => {
    const card = parse(cards.aventura);

    expect(card).toMatchObject({
      imageUrl: cards.aventura.image_uris.normal,
      imageBackUrl: null,
    });
    expect(card?.faces?.map((face) => face.manaCost)).toEqual(["{2}{R}", "{1}{R}"]);
  });

  it("aceita cartas que só trazem a identidade e o tipo nas faces", () => {
    expect(parse(cards.reversivel)).toMatchObject({
      oracleId: cards.reversivel.card_faces[0]!.oracle_id,
      typeLine: "Legendary Creature — Merfolk Wizard",
    });
  });

  it.each(["missing", "placeholder"])("ignora a imagem marcada como %s", (image_status) => {
    expect(parse({ ...cards.semImagem, image_status })).toMatchObject({
      imageStatus: image_status,
      imageUrl: null,
      imageBackUrl: null,
    });
  });

  it("mantém número de colecionador com símbolo e poder variável", () => {
    expect(parse(cards.estrela)?.collectorNumber).toBe(cards.estrela.collector_number);
    expect(parse({ ...cards.comum, collector_number: "123★" })?.collectorNumber).toBe("123★");
    expect(parse(cards.asterisco)?.faces?.[0]).toMatchObject({ power: "*", toughness: "1+*" });
  });

  it("guarda a lealdade e o acabamento etched", () => {
    expect(parse(cards.planinauta)?.faces?.[0]?.loyalty).toBe(cards.planinauta.loyalty);
    expect(parse(cards.etched)?.finishes).toContain("etched");
  });

  it("em português sem texto impresso, não traz o texto nem o tipo em inglês", () => {
    const card = { ...cards.comum, printed_text: undefined, printed_type_line: undefined };

    expect(parse(card)?.faces).toEqual([
      { name: "Aarakocra Furtivo", manaCost: "{3}{U}", power: "1", toughness: "4" },
    ]);
  });

  it("em inglês, guarda o texto oficial, e não o impresso", () => {
    const card = parse({ ...cards.asterisco, printed_text: "texto antigo" });

    expect(card?.printedName).toBeNull();
    expect(card?.faces?.[0]?.text).toBe(cards.asterisco.oracle_text);
  });

  it("em outros idiomas, não guarda dados de jogo", () => {
    expect(parse(cards.japones)).toMatchObject({ lang: "ja", faces: null });
  });

  it("descarta cartas que não existem em papel", () => {
    expect(parse(cards.digital)).toBeNull();
  });
});

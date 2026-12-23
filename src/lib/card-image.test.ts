import { describe, expect, it } from "vitest";

import { artImage, largeImage, pickImages, smallImage } from "./card-image";

const front = (name: string) => ({ imageUrl: `https://x/normal/${name}.jpg`, imageBackUrl: null });
const none = { imageUrl: null, imageBackUrl: null };

describe("pickImages", () => {
  it("prefere a imagem no idioma da cópia", () => {
    expect(pickImages(front("pt"), front("en"))).toEqual(front("pt"));
  });

  it("sem ela, usa a da impressão de base", () => {
    expect(pickImages(none, front("en"))).toEqual(front("en"));
    expect(pickImages(null, front("en"))).toEqual(front("en"));
  });

  it("não mistura a frente de uma carta com o verso de outra", () => {
    const both = { imageUrl: "https://x/en-frente.jpg", imageBackUrl: "https://x/en-verso.jpg" };

    expect(pickImages(front("pt"), both)).toEqual(front("pt"));
    expect(pickImages(none, both)).toEqual(both);
  });

  it("sem nenhuma imagem, devolve null", () => {
    expect(pickImages(none, none)).toEqual(none);
  });
});

describe("largeImage", () => {
  it("troca o tamanho no endereço do Scryfall", () => {
    expect(largeImage("https://cards.scryfall.io/normal/front/a/b/ab.jpg?1782853528")).toBe(
      "https://cards.scryfall.io/large/front/a/b/ab.jpg?1782853528",
    );
  });

  it("mantém endereços de outro formato", () => {
    expect(largeImage("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  });
});

describe("artImage", () => {
  it("troca o tamanho no endereço do Scryfall", () => {
    expect(artImage("https://cards.scryfall.io/normal/back/a/b/ab.jpg?1782853528")).toBe(
      "https://cards.scryfall.io/art_crop/back/a/b/ab.jpg?1782853528",
    );
  });

  it("em endereços de outro formato não há arte: a carta inteira não serve de fundo", () => {
    expect(artImage("https://example.com/a.jpg")).toBeNull();
  });
});

describe("smallImage", () => {
  it("troca o tamanho no endereço do Scryfall e mantém os de outro formato", () => {
    expect(smallImage("https://cards.scryfall.io/normal/front/a/b/ab.jpg?1782853528")).toBe(
      "https://cards.scryfall.io/small/front/a/b/ab.jpg?1782853528",
    );
    expect(smallImage("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  });
});

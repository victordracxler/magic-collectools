/** Imagens de uma carta no tamanho `normal`; `imageBackUrl` só existe em cartas de dupla face. */
export type CardImages = { imageUrl: string | null; imageBackUrl: string | null };

/** A do idioma da cópia; sem ela, a da impressão de base. Frente e verso vêm da mesma carta. */
export function pickImages(localized: CardImages | null | undefined, base: CardImages): CardImages {
  const { imageUrl, imageBackUrl } = localized?.imageUrl ? localized : base;
  return { imageUrl, imageBackUrl };
}

/** Versão maior da imagem do Scryfall, para o detalhe com internet. */
export const largeImage = (url: string) => url.replace("/normal/", "/large/");

/** Versão pequena, para listas com muitas cartas. */
export const smallImage = (url: string) => url.replace("/normal/", "/small/");

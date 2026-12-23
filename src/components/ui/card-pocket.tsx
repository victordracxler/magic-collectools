import type { ReactNode } from "react";

/**
 * O bolso em que a carta fica, sempre inteira. O brilho é do bolso, por trás da carta: a imagem
 * oficial aparece sem nada por cima. É um <span> para caber dentro de um botão.
 */
export function CardPocket({
  fill = false,
  children,
}: {
  /** Em uma grade, ocupa a altura toda, para os bolsos da mesma fileira ficarem iguais. */
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      data-card-pocket
      className={`block rounded-pocket border border-line bg-pocket bg-linear-to-b from-(--pocket-shine) to-transparent to-[2rem] p-[7px] ${fill ? "h-full" : ""}`}
    >
      {children}
    </span>
  );
}

import type { ReactNode } from "react";

/**
 * O bolso em que a carta fica, sempre inteira. O brilho é do bolso, por trás da carta: a imagem
 * oficial aparece sem nada por cima. É um <span> para caber dentro de um botão.
 */
export function CardPocket({
  fill = false,
  small = false,
  selected = false,
  flagged = false,
  vacant = false,
  children,
}: {
  /** Em uma grade, ocupa a altura toda, para os bolsos da mesma fileira ficarem iguais. */
  fill?: boolean;
  /** Margem de miniatura. */
  small?: boolean;
  /** O contorno fica por dentro, onde a carta não chega. */
  selected?: boolean;
  /** O mesmo contorno, na cor de alerta: a carta tem um problema, dito em texto por perto. */
  flagged?: boolean;
  /** Contorno tracejado, de lugar vazio: a pessoa não tem a carta. */
  vacant?: boolean;
  children?: ReactNode;
}) {
  const dashed = vacant && !flagged;
  return (
    <span
      data-card-pocket
      className={`block bg-pocket ${dashed ? "border-2 border-dashed border-muted" : "border border-line"} ${
        small
          ? "rounded-[5px] p-[2px]"
          : `rounded-pocket bg-linear-to-b from-(--pocket-shine) to-transparent to-[2rem] ${
              // O contorno mais grosso não pode apertar a carta.
              dashed ? "p-[6px]" : "p-[7px]"
            }`
      } ${fill ? "h-full" : ""} ${
        selected
          ? "inset-ring-3 inset-ring-accent"
          : flagged
            ? "inset-ring-3 inset-ring-danger"
            : ""
      }`}
    >
      {children}
    </span>
  );
}

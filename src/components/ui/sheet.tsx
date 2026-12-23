import type { ComponentProps } from "react";

/** A folha do fichário: guarda o conteúdo da tela, sobre o fundo com textura. */
export function Sheet({ className = "", ...div }: ComponentProps<"div">) {
  return <div {...div} className={`rounded-sheet bg-sheet p-4 shadow-sheet ${className}`} />;
}

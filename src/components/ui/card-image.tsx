"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";

/** Proporção oficial. Os cantos acompanham o tamanho: os da imagem do Scryfall são brancos. */
const shape = "aspect-[488/680] w-full rounded-[5%/3.6%]";

/**
 * Imagem oficial da carta. Tenta os endereços em ordem e, se nenhum abrir, mostra o que vier em
 * `children`.
 */
export function CardImage({
  sources,
  alt,
  className = "",
  children,
  ...image
}: { sources: (string | null)[]; alt: string } & ComponentProps<"img">) {
  const ref = useRef<HTMLImageElement>(null);
  // Guarda os endereços, e não quantos falharam: a mesma falha pode ser vista duas vezes.
  const [failed, setFailed] = useState<string[]>([]);
  const src = sources.find((source) => source !== null && !failed.includes(source));

  useEffect(() => {
    // A falha pode acontecer antes de o React assumir a página, e aí `onError` não dispara.
    const element = ref.current;
    if (src && element?.complete && element.naturalWidth === 0 && element.currentSrc) {
      setFailed((known) => [...known, src]);
    }
  }, [src]);

  if (!src) {
    return (
      <span
        className={`${shape} flex flex-col items-center justify-center gap-1 border border-dashed border-muted p-3 text-center`}
      >
        {children}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- o otimizador do Next exige rede
    <img
      ref={ref}
      src={src}
      alt={alt}
      onError={() => setFailed((known) => [...known, src])}
      className={`${shape} bg-line ${className}`}
      {...image}
    />
  );
}

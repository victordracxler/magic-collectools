"use client";

import { useState } from "react";
import { createPortal } from "react-dom";

import { CardImage } from "@/components/ui/card-image";
import type { CardImages } from "@/lib/card-image";

const ENLARGED = { width: 320, height: 446, margin: 8 };

/**
 * Foto de um bolso. Com o mouse sobre ela, a carta aparece ampliada ao lado do bolso, sem cobrir o nome,
 * que fica embaixo da foto.
 */
export function ResultPhoto({ imageUrl, name }: Pick<CardImages, "imageUrl"> & { name: string }) {
  const [place, setPlace] = useState<{ left: number; top: number; width: number }>();

  function enlarge(photo: HTMLElement) {
    const { margin } = ENLARGED;
    const pocket = photo.closest("[data-card-pocket]")!.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const right = clientWidth - pocket.right - 2 * margin;
    const left = pocket.left - 2 * margin;
    const onRight = right >= ENLARGED.width || right >= left;
    const width = Math.min(ENLARGED.width, onRight ? right : left);
    // Sem espaço para ficar maior que a do bolso, não há o que ampliar.
    if (width <= pocket.width) return;
    const height = (width * ENLARGED.height) / ENLARGED.width;
    const middle = (pocket.top + pocket.bottom - height) / 2;
    setPlace({
      left: onRight ? pocket.right + margin : pocket.left - margin - width,
      top: Math.max(margin, Math.min(middle, clientHeight - height - margin)),
      width,
    });
  }

  return (
    <span
      className="block"
      onPointerEnter={(event) => {
        // No toque, a foto faz parte do botão que abre a carta.
        if (event.pointerType === "mouse") enlarge(event.currentTarget);
      }}
      onPointerLeave={() => setPlace(undefined)}
      onClick={() => setPlace(undefined)}
    >
      <CardImage key={imageUrl} sources={[imageUrl]} alt="" loading="lazy">
        {/* O nome já está embaixo da foto; aqui, ocupa o lugar dela. */}
        <span aria-hidden="true" className="font-medium">
          {name}
        </span>
      </CardImage>
      {imageUrl &&
        place &&
        // Fora da lista, que corta o que passa de cada bolso.
        createPortal(
          <span
            data-enlarged
            aria-hidden="true"
            className="pointer-events-none fixed z-40"
            style={place}
          >
            <CardImage sources={[imageUrl]} alt="" className="shadow-sheet" />
          </span>,
          document.body,
        )}
    </span>
  );
}

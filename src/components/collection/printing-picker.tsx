"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { TextField } from "@/components/ui/field";
import { normalizeText } from "@/lib/search";
import type { Printing } from "@/server/cards/search";

/** Edições da carta, com filtro quando são muitas. */
export function PrintingPicker({
  name,
  printings,
  narrow = false,
  onChoose,
}: {
  name: string;
  printings: Printing[];
  /** Para caber na janela do detalhe. */
  narrow?: boolean;
  onChoose: (printing: Printing) => void;
}) {
  const t = useTranslations("Collection");
  const [filter, setFilter] = useState("");
  const wanted = normalizeText(filter);
  const shown = printings.filter(({ setName, setCode, collectorNumber }) =>
    normalizeText(`${setName} ${setCode} #${collectorNumber}`).includes(wanted),
  );

  return (
    <section className="space-y-4" aria-label={t("addCard.choosePrinting")}>
      <h3 className="font-semibold">{t("addCard.choosePrinting")}</h3>
      {printings.length > 8 && (
        <TextField
          type="search"
          label={t("addCard.filterPrintings")}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      )}
      {shown.length === 0 && <p className="text-sm text-muted">{t("addCard.noPrintings")}</p>}
      <ul
        className={`grid grid-cols-2 gap-3 ${narrow ? "" : "sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7"}`}
      >
        {shown.map((printing) => (
          <li
            key={printing.cardId}
            className="[contain-intrinsic-size:auto_20rem] [content-visibility:auto]"
          >
            <button
              type="button"
              onClick={() => onChoose(printing)}
              className="block h-full w-full rounded-pocket text-left focus-visible:-outline-offset-3"
            >
              <CardPocket fill>
                <CardImage sources={[printing.imageUrl]} alt="" loading="lazy">
                  <span className="font-medium">{name}</span>
                </CardImage>
                <span className="mt-1.5 block text-sm font-semibold">{printing.setName}</span>
                <span className="text-sm text-muted">
                  {t("printingYear", {
                    set: printing.setCode.toUpperCase(),
                    number: printing.collectorNumber,
                    year: printing.releasedAt.slice(0, 4),
                  })}
                </span>
              </CardPocket>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

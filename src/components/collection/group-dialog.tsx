"use client";

import { useTranslations } from "next-intl";

import { CardImage } from "@/components/ui/card-image";
import { Dialog } from "@/components/ui/dialog";
import { displayName, type CardGroup } from "@/lib/collection-view";

import { useCardLabels } from "./ui";

/** Os itens de uma carta agrupada; escolher um abre o detalhe dele por cima. */
export function GroupDialog({
  group: { items, copies, editions },
  onOpen,
  onClose,
}: {
  group: CardGroup;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Collection");
  const labels = useCardLabels();
  const [first] = items;
  const name = displayName(first);

  return (
    <Dialog
      label={t("group.title", { name })}
      closeLabel={t("detail.close")}
      width="medium"
      onClose={onClose}
    >
      <div className="pr-10">
        <h2 className="text-[1.5625rem] leading-tight font-bold">{name}</h2>
        {first.printedName && <p className="text-sm text-muted">{first.name}</p>}
        <p className="text-sm text-muted">{t("group.summary", { editions, copies })}</p>
      </div>
      <ul className="mt-4 divide-y divide-line">
        {items.map((card) => (
          <li key={card.id}>
            <button
              type="button"
              onClick={() => onOpen(card.id)}
              className="flex w-full items-center gap-4 py-2 text-left"
            >
              <span className="w-12 shrink-0 overflow-hidden">
                <CardImage key={card.imageUrl} sources={[card.imageUrl]} alt="" loading="lazy" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{card.setName}</span>
                <span className="flex flex-wrap gap-x-2 text-sm text-muted">
                  <span>
                    {t("printing", {
                      set: card.setCode.toUpperCase(),
                      number: card.collectorNumber,
                    })}
                  </span>{" "}
                  <span>{labels.finish(card.finish)}</span> <span>{card.condition}</span>{" "}
                  <span>{labels.language(card.language)}</span>{" "}
                  <span>{card.location?.name ?? t("noLocation")}</span>
                </span>
              </span>
              <span className="shrink-0 tabular-nums">
                {t("copies", { quantity: card.quantity })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

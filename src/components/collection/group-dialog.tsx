"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { displayName, type CardGroup } from "@/lib/collection-view";

import { CardImage, CloseButton, mutedClass, useCardLabels } from "./ui";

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
  const dialog = useRef<HTMLDialogElement>(null);
  const [first] = items;
  const name = displayName(first);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={t("group.title", { name })}
      onClose={onClose}
      className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-lg bg-white p-4 text-zinc-900 backdrop:bg-black/60 sm:p-6 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <CloseButton label={t("detail.close")} onClick={() => dialog.current?.close()} />
      <div className="pr-10">
        <h2 className="text-xl font-semibold">{name}</h2>
        {first.printedName && <p className={mutedClass}>{first.name}</p>}
        <p className={mutedClass}>{t("group.summary", { editions, copies })}</p>
      </div>
      <ul className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
        {items.map((card) => (
          <li key={card.id}>
            <button
              type="button"
              onClick={() => onOpen(card.id)}
              className="flex w-full items-center gap-4 py-2 text-left"
            >
              <span className="w-12 shrink-0 overflow-hidden">
                <CardImage
                  key={card.imageUrl}
                  sources={[card.imageUrl]}
                  alt=""
                  loading="lazy"
                  className="aspect-[488/680] w-full rounded bg-zinc-200 dark:bg-zinc-800"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{card.setName}</span>
                <span className={`flex flex-wrap gap-x-2 ${mutedClass}`}>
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
    </dialog>
  );
}

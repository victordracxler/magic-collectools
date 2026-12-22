"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { largeImage } from "@/lib/card-image";
import { displayName } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { buttonClass, CardImage, CloseButton, mutedClass, useCardLabels } from "./ui";

// Dados de uma carta da coleção, só para leitura: servem ao detalhe e à consulta sem internet.

export function CardHeading({ card }: { card: OfflineCard }) {
  const t = useTranslations("Collection");
  return (
    <div className="sm:pr-8">
      <h2 className="text-xl font-semibold">{displayName(card)}</h2>
      {card.printedName && <p className={mutedClass}>{card.name}</p>}
      <p className={mutedClass}>
        {card.setName}{" "}
        {t("printing", { set: card.setCode.toUpperCase(), number: card.collectorNumber })}
      </p>
    </div>
  );
}

/** Atributos da cópia e onde ela está. */
export function CardFacts({ card }: { card: OfflineCard }) {
  const t = useTranslations("Collection");
  const labels = useCardLabels();
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <Attribute label={t("columns.quantity")}>{card.quantity}</Attribute>
        <Attribute label={t("columns.finish")}>{labels.finish(card.finish)}</Attribute>
        <Attribute label={t("columns.condition")}>{labels.condition(card.condition)}</Attribute>
        <Attribute label={t("columns.language")}>{labels.language(card.language)}</Attribute>
      </dl>
      <Places card={card} />
    </>
  );
}

/** Texto da carta em inglês, seja qual for o idioma da cópia. */
export function CardText({ card }: { card: OfflineCard }) {
  const t = useTranslations("Collection");
  if (card.englishText.length === 0) return null;
  return (
    <section className="space-y-2">
      <h3 className="font-medium">{t("detail.englishText")}</h3>
      {card.englishText.map(({ name, text }, index) => (
        <div key={index} lang="en">
          {/* O nome só distingue as faces: o da carta inteira já está no título. */}
          {name !== card.name && <p className={mutedClass}>{name}</p>}
          <p className="break-words whitespace-pre-line">{text}</p>
        </div>
      ))}
    </section>
  );
}

function Attribute({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className={mutedClass}>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

export function CardFaces({
  card,
  large = false,
  missing,
}: {
  card: OfflineCard;
  /** Tenta antes a imagem maior, que nunca fica guardada no aparelho. */
  large?: boolean;
  /** Explicação para quando não há imagem. */
  missing?: string;
}) {
  const t = useTranslations("Collection");
  const [back, setBack] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const name = displayName(card);
  const url = back ? card.imageBackUrl : card.imageUrl;
  const image = {
    sources: [large && url ? largeImage(url) : null, url],
    alt: back ? t("detail.backOf", { name }) : name,
  };

  return (
    <div className="mx-auto w-56 space-y-2 sm:w-full">
      <div className="relative">
        <CardImage key={url} {...image} onLoad={() => setLoadedUrl(url)}>
          <span className="font-medium">{name}</span>
          <span className={mutedClass}>{card.setName}</span>
          {missing && <span className={mutedClass}>{missing}</span>}
        </CardImage>
        {url && loadedUrl === url && (
          <button
            type="button"
            aria-label={t("detail.enlarge")}
            onClick={() => setEnlarged(true)}
            className="absolute inset-0 cursor-zoom-in rounded-xl"
          />
        )}
      </div>
      {enlarged && <EnlargedImage {...image} onClose={() => setEnlarged(false)} />}
      {card.imageBackUrl && (
        <button type="button" onClick={() => setBack(!back)} className={`${buttonClass} w-full`}>
          {t(back ? "detail.showFront" : "detail.showBack")}
        </button>
      )}
    </div>
  );
}

/** A imagem no maior tamanho que cabe na tela. Tocar em qualquer lugar fecha. */
function EnlargedImage({
  onClose,
  ...image
}: {
  sources: (string | null)[];
  alt: string;
  onClose: () => void;
}) {
  const t = useTranslations("Collection");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={t("detail.enlarged")}
      // No React, estes eventos sobem até a janela do detalhe, que se fecharia junto.
      onCancel={(event) => event.stopPropagation()}
      onClose={(event) => {
        event.stopPropagation();
        onClose();
      }}
      onClick={() => dialog.current?.close()}
      className="h-full max-h-none w-full max-w-none cursor-zoom-out bg-transparent p-4 backdrop:bg-black/85"
    >
      {/* O clique sobe até a janela, que fecha. */}
      <CloseButton label={t("detail.close")} />
      <div className="flex h-full items-center justify-center">
        <div className="w-[min(100%,42rem,calc((100dvh-2rem)*488/680))]">
          {/* Cantos na proporção da carta: os da imagem do Scryfall são brancos. */}
          <CardImage {...image} className="aspect-[488/680] w-full rounded-[5%/3.6%]">
            <span className="font-medium text-white">{image.alt}</span>
          </CardImage>
        </div>
      </div>
    </dialog>
  );
}

/** Os decks vêm primeiro; "Sem local" só aparece quando não há nem deck nem local (CA-COL-02). */
function Places({ card: { decks, location } }: { card: OfflineCard }) {
  const t = useTranslations("Collection");
  return (
    <div className="space-y-1">
      <h3 className="font-medium">{t("detail.where")}</h3>
      <ul aria-label={t("detail.where")}>
        {decks.map(({ name, quantity }, index) => (
          <li key={index}>{t("detail.inDeck", { deck: name, quantity })}</li>
        ))}
        {location && <li>{location.name}</li>}
        {!location && decks.length === 0 && <li>{t("noLocation")}</li>}
      </ul>
    </div>
  );
}

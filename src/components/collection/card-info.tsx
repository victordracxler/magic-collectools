"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { CloseButton } from "@/components/ui/dialog";
import { largeImage } from "@/lib/card-image";
import { currentTabClass, tabClass } from "@/components/ui/tabs";
import { displayName, NO_LOCATION } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { useCardLabels } from "./ui";

// Dados de uma carta da coleção, só para leitura: servem ao detalhe e à consulta sem internet.

export function CardHeading({ card }: { card: OfflineCard }) {
  const t = useTranslations("Collection");
  return (
    <div>
      <h2 className="text-[1.5625rem] leading-tight font-bold break-words">{displayName(card)}</h2>
      {card.printedName && <p className="text-sm text-muted">{card.name}</p>}
      <p className="text-sm text-muted">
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
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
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
      <h3 className="font-semibold">{t("detail.englishText")}</h3>
      {card.englishText.map(({ name, text }, index) => (
        <div key={index} lang="en">
          {/* O nome só distingue as faces: o da carta inteira já está no título. */}
          {name !== card.name && <p className="text-sm text-muted">{name}</p>}
          <p className="break-words whitespace-pre-line">{text}</p>
        </div>
      ))}
    </section>
  );
}

function Attribute({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

export function CardFaces({
  card,
  back,
  onBack,
  large = false,
  missing,
}: {
  card: Pick<OfflineCard, "name" | "printedName" | "imageUrl" | "imageBackUrl"> & {
    setName?: string;
  };
  /** O verso está à mostra. */
  back: boolean;
  onBack: (back: boolean) => void;
  /** Tenta antes a imagem maior, que nunca fica guardada no aparelho. */
  large?: boolean;
  /** Explicação para quando não há imagem. */
  missing?: string;
}) {
  const t = useTranslations("Collection");
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const name = displayName(card);
  const url = back ? card.imageBackUrl : card.imageUrl;
  const image = {
    sources: [large && url ? largeImage(url) : null, url],
    alt: back ? t("detail.backOf", { name }) : name,
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <CardPocket>
          <CardImage key={url} {...image} onLoad={() => setLoadedUrl(url)}>
            <span className="font-medium">{name}</span>
            <span className="text-sm text-muted">{card.setName}</span>
            {missing && <span className="text-sm text-muted">{missing}</span>}
          </CardImage>
        </CardPocket>
        {url && loadedUrl === url && (
          <button
            type="button"
            aria-label={t("detail.enlarge")}
            onClick={() => setEnlarged(true)}
            className="absolute inset-0 cursor-zoom-in rounded-pocket"
          />
        )}
      </div>
      {enlarged && <EnlargedImage {...image} onClose={() => setEnlarged(false)} />}
      {card.imageBackUrl && (
        <Button onClick={() => onBack(!back)} className="w-full">
          {t(back ? "detail.showFront" : "detail.showBack")}
        </Button>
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
          <CardImage {...image}>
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
      <h3 className="font-semibold">{t("detail.where")}</h3>
      <ul aria-label={t("detail.where")} className="break-words">
        {decks.map(({ name, quantity }, index) => (
          <li key={index}>{t("detail.inDeck", { deck: name, quantity })}</li>
        ))}
        {location && (
          <li className={decks.length > 0 ? "text-muted" : ""}>
            {t("detail.storedIn", { location: location.name })}
          </li>
        )}
        {!location && decks.length === 0 && <li>{t("noLocation")}</li>}
      </ul>
    </div>
  );
}

/** A aba do local da carta, presa ao que está embaixo dela; leva às cartas guardadas ali. */
export function PlaceTab({
  card: { location },
  onLocation,
}: {
  card: OfflineCard;
  onLocation: (locationId: string) => void;
}) {
  const t = useTranslations("Collection");
  const name = location?.name ?? t("noLocation");
  return (
    <button
      type="button"
      aria-label={t("detail.sameLocation", { location: name })}
      title={name}
      onClick={() => onLocation(location?.id ?? NO_LOCATION)}
      className={`${tabClass} ${currentTabClass} min-w-0 shrink`}
    >
      {name}
    </button>
  );
}

/** Decoração do alto do detalhe completo. Sem a arte, fica a cor lisa do bolso. */
export function CardArt({ url }: { url: string | null }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <div
      aria-hidden="true"
      data-card-art
      className="absolute inset-0 -z-10 overflow-hidden bg-pocket"
    >
      {url && state !== "failed" && (
        // eslint-disable-next-line @next/next/no-img-element -- o otimizador do Next exige rede
        <img
          src={url}
          alt=""
          onLoad={() => setState("ready")}
          onError={() => setState("failed")}
          className={`size-full object-cover transition-opacity duration-150 ${state === "ready" ? "" : "opacity-0"}`}
        />
      )}
    </div>
  );
}

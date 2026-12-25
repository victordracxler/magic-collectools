"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { Dialog } from "@/components/ui/dialog";
import { PageTitle } from "@/components/ui/page-title";
import { Sheet } from "@/components/ui/sheet";
import type { DeckSummary } from "@/server/decks/decks";

import { DeckBox } from "./deck-box";
import { DeckEdge } from "./deck-edge";
import { DeckForm } from "./deck-form";
import { DeckTag } from "./deck-status";
import { DeckSize, useFormatName } from "./ui";

export function DeckList({ decks }: { decks: DeckSummary[] }) {
  const t = useTranslations("Decks");
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  return (
    <div className="max-w-[60rem] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>{t("title")}</PageTitle>
        {decks.length > 0 && (
          <Button variant="primary" onClick={() => setCreating(true)}>
            {t("create")}
          </Button>
        )}
      </div>
      {decks.length === 0 ? (
        <Sheet className="max-w-[672px] space-y-4 sm:p-6">
          <p className="font-semibold">{t("empty")}</p>
          <p className="text-muted">{t("emptyHint")}</p>
          <Button variant="primary" onClick={() => setCreating(true)}>
            {t("createFirst")}
          </Button>
        </Sheet>
      ) : (
        <Sheet className="px-2 py-2">
          <ul aria-label={t("title")} className="divide-y divide-line">
            {decks.map((deck) => (
              <DeckRow key={deck.id} deck={deck} />
            ))}
          </ul>
        </Sheet>
      )}
      {creating && (
        <Dialog
          variant="center"
          label={t("create")}
          closeLabel={t("close")}
          onClose={() => setCreating(false)}
        >
          <h2 className="mb-4 pr-10 text-xl leading-tight font-bold">{t("create")}</h2>
          <DeckForm
            autoFocus
            submit={t("create")}
            onSaved={({ id }) => router.push(`/decks/${id}`)}
            onCancel={() => setCreating(false)}
          />
        </Dialog>
      )}
    </div>
  );
}

function DeckRow({ deck }: { deck: DeckSummary }) {
  const t = useTranslations("Decks");
  const format = useFormatter();
  const formatName = useFormatName();
  const { commanders, main, side, types } = deck;
  const ofTypes = types.reduce((sum, { copies }) => sum + copies, 0);

  return (
    <li>
      <Link
        href={`/decks/${deck.id}`}
        className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 rounded-pocket px-2 py-3 hover:bg-pocket sm:grid-cols-[5rem_minmax(0,1fr)_auto] focus-visible:-outline-offset-3"
      >
        <CommanderPockets commanders={commanders} />
        <span className="min-w-0 space-y-2">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0 text-lg leading-tight font-semibold break-words">
              {deck.name}
            </span>{" "}
            <DeckTag status={deck.status} />
          </span>{" "}
          <span className="block text-sm break-words text-muted">
            {formatName(deck.format)}
            {commanders.length > 0 && (
              <span className="block text-ink">
                {format.list(commanders.map(({ name }) => name))}
              </span>
            )}
          </span>
          <DeckEdge
            format={deck.format}
            commanders={main - ofTypes}
            types={types}
            className="h-5"
          />
        </span>{" "}
        <span className="col-start-2 text-lg font-semibold sm:col-start-auto sm:text-right">
          <DeckSize format={deck.format} count={main} />
          {side > 0 && (
            <span className="ml-3 text-sm font-normal text-muted sm:ml-0 sm:block">
              {t("sideSize", { count: side })}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

/** Os comandantes, um atrás do outro; sem nenhum, a caixa do deck. */
function CommanderPockets({ commanders }: Pick<DeckSummary, "commanders">) {
  const [first, second] = commanders;
  return (
    <span aria-hidden="true" className={`relative block ${second ? "pr-3 pb-3" : ""}`}>
      <CardPocket small>
        {first ? (
          <CardImage key={first.imageUrl} sources={[first.imageUrl]} alt="" loading="lazy" />
        ) : (
          <span className="flex aspect-[488/680] items-center justify-center text-muted">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="w-1/2"
            >
              <DeckBox />
            </svg>
          </span>
        )}
      </CardPocket>
      {second && (
        <span className="absolute right-0 bottom-0 block w-[80%]">
          <CardPocket small>
            <CardImage key={second.imageUrl} sources={[second.imageUrl]} alt="" loading="lazy" />
          </CardPocket>
        </span>
      )}
    </span>
  );
}

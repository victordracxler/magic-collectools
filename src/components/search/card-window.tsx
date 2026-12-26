"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";

import { ManaText } from "@/components/cards/mana-text";
import { CardArt, CardFaces } from "@/components/collection/card-info";
import { CopyForm, type CopyDefaults } from "@/components/collection/copy-form";
import type { ItemValues } from "@/components/collection/item-fields";
import { StepPanel, useErrorText, useSave } from "@/components/collection/ui";
import { AddToDeck } from "@/components/decks/add-to-deck";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Message } from "@/components/ui/message";
import { currentTabClass, tabClass } from "@/components/ui/tabs";
import { artImage } from "@/lib/card-image";
import { addItem, getCard, type Result } from "@/lib/collection-client";
import { displayName } from "@/lib/collection-view";
import { comparisonPath } from "@/lib/navigation";
import type { ComparedCard } from "@/server/cards/comparison";
import type { OwnedMatch } from "@/server/cards/search";

/** Uma carta achada em "Todas as cartas": os dados dela e o que dá para fazer com ela (REQ-BUS-03). */
export function CardWindow({
  match,
  set,
  copy,
  onAdded,
  onClose,
}: {
  match: OwnedMatch;
  /** Edição escolhida no filtro: já vem no cadastro. */
  set: string;
  copy: CopyDefaults;
  /** Gravou, e a busca continua. `values` são os dados da cópia, se a carta foi para a coleção. */
  onAdded: (notices: string[], values?: ItemValues) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Search");
  const tCollection = useTranslations("Collection");
  const errorText = useErrorText();
  const router = useRouter();
  const save = useSave();
  const [step, setStep] = useState<"view" | "copy" | "deck">("view");
  const [details, setDetails] = useState<Result<ComparedCard>>();
  const [turned, setTurned] = useState(false);

  useEffect(() => {
    let current = true;
    void getCard(match).then((result) => {
      if (current) setDetails(result);
    });
    return () => {
      current = false;
    };
  }, [match]);

  const card = details?.ok ? details.data : undefined;
  const sides = card ? [card.pt, card.en] : [];
  const imageBackUrl =
    sides.find((side) => side?.imageUrl === match.imageUrl)?.imageBackUrl ?? null;
  const url = turned ? imageBackUrl : match.imageUrl;
  const art = url && artImage(url);
  const back = () => setStep("view");

  return (
    <Dialog
      variant="full"
      label={displayName(match)}
      closeLabel={step === "view" ? t("back") : t("card.backToCard")}
      busy={save.busy}
      onLeave={(close) => (step === "view" ? close() : back())}
      onClose={onClose}
    >
      <StepPanel step={step}>
        {step === "view" ? (
          <div className="relative isolate pb-[calc(2rem+env(safe-area-inset-bottom))]">
            <div className="absolute inset-x-0 top-0 h-[18.125rem]">
              <CardArt key={art} url={art} />
              {/* Os cantos de cima da folha, com a arte por trás deles. */}
              <div className="absolute inset-x-0 -bottom-px h-[13px] rounded-t-sheet bg-sheet" />
            </div>
            <div className="relative flex justify-between gap-3 px-5 pt-11">
              {/* A aba que, no detalhe da coleção, diz onde a carta está guardada. */}
              <div className="flex h-[14.625rem] min-w-0 items-end">
                <p className={`${tabClass} ${currentTabClass} flex shrink items-center px-3`}>
                  {t("card.owned", { owned: (card ?? match).owned })}
                </p>
              </div>
              <div className="w-[12.875rem] shrink-0">
                <CardFaces
                  card={{ ...match, imageBackUrl }}
                  back={turned && imageBackUrl !== null}
                  onBack={setTurned}
                  large
                />
              </div>
            </div>
            <div className="relative space-y-5 px-5 pt-5">
              <div>
                <h2 className="text-[1.5625rem] leading-tight font-bold break-words">
                  {displayName(match)}
                </h2>
                {match.printedName && <p className="text-sm text-muted">{match.name}</p>}
              </div>
              <RequiresConnection>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="primary"
                    data-autofocus
                    onClick={() => setStep("copy")}
                    className="col-span-2"
                  >
                    {t("card.add")}
                  </Button>
                  <Button onClick={() => setStep("deck")}>{t("card.addToDeck")}</Button>
                  <Button onClick={() => router.push(comparisonPath([match.cardId]))}>
                    {t("card.compare")}
                  </Button>
                </div>
              </RequiresConnection>
              {details && !details.ok && (
                <Message role="alert">{errorText(details.code, "SEARCH_FAILED")}</Message>
              )}
              {!details && <p role="status">{t("card.loading")}</p>}
              {card && <CardData card={card} />}
            </div>
          </div>
        ) : (
          // O título fica ao lado do botão de voltar da janela.
          <div className="space-y-4 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
            <h2 className="flex min-h-11 items-center pl-12 text-xl leading-tight font-bold">
              {step === "copy" ? t("card.add") : displayName(match)}
            </h2>
            {step === "copy" && set && !details && (
              <p role="status">{tCollection("addCard.loading")}</p>
            )}
            {step === "copy" && (!set || details) && (
              <CopyForm
                {...copy}
                match={match}
                // Com uma edição no filtro, a da imagem; sem isso, a pessoa escolhe.
                pick={(printings) =>
                  set && card
                    ? printings.find(
                        ({ setCode, collectorNumber }) =>
                          setCode === card.printing.setCode &&
                          collectorNumber === card.printing.collectorNumber,
                      )
                    : undefined
                }
                busy={save.busy}
                submitLabel={tCollection("addCard.submit")}
                savingLabel={tCollection("addCard.saving")}
                cancelLabel={tCollection("detail.cancel")}
                onCancel={back}
                onSubmit={async (item, values) => {
                  const result = await save.run(() => addItem(item));
                  if (!result) return;
                  if (!result.ok) return errorText(result.code, "SAVE_FAILED");
                  const { quantity } = result.data;
                  onAdded(
                    [tCollection("addCard.done", { name: displayName(match), quantity })],
                    values,
                  );
                }}
              />
            )}
            {step === "deck" && (
              <AddToDeck
                source={{ match, set, copy }}
                save={save}
                onAdded={onAdded}
                onCancel={back}
              />
            )}
          </div>
        )}
      </StepPanel>
    </Dialog>
  );
}

/** Custo, tipo e texto de cada face, em português quando há, e os decks em que a carta está. */
function CardData({ card: { pt, en, decks } }: { card: ComparedCard }) {
  const t = useTranslations("Search");
  const tCollection = useTranslations("Collection");
  const { faces } = pt ?? en;
  return (
    <>
      <div lang={pt ? "pt" : "en"} className="space-y-5">
        {faces.map(({ name, manaCost, typeLine, text }, index) => (
          <section key={index} className="space-y-3">
            {/* O nome só distingue as faces: o da carta inteira já está no título. */}
            {faces.length > 1 && <h3 className="font-semibold">{name}</h3>}
            <dl className="space-y-3">
              {manaCost && (
                <Datum label={t("card.cost")}>
                  <span className="text-[1.2rem]">
                    <ManaText text={manaCost} />
                  </span>
                </Datum>
              )}
              {typeLine && (
                <Datum label={t("card.type")}>
                  <strong>{typeLine}</strong>
                </Datum>
              )}
              {text && (
                <Datum label={t("card.text")}>
                  <span className="break-words whitespace-pre-line">
                    <ManaText text={text} />
                  </span>
                </Datum>
              )}
            </dl>
          </section>
        ))}
      </div>
      {decks.length > 0 && (
        <section className="space-y-1">
          <h3 className="font-semibold">{t("card.decks")}</h3>
          <ul aria-label={t("card.decks")} className="break-words">
            {decks.map(({ name, quantity }, index) => (
              <li key={index}>{tCollection("detail.inDeck", { deck: name, quantity })}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Datum({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt lang="pt-BR" className="text-sm text-muted">
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

"use client";

import { useFormatter, useTranslations } from "next-intl";

import type { CardProblem, DeckCheck, Problem } from "@/lib/deck-rules";
import { isCommander } from "@/lib/decks";

import { useFormatName } from "./ui";

/** "Incompleto" é neutra, porque todo deck começa assim; só "Ilegal" usa a cor de alerta. */
const TAGS = {
  incomplete: "border-muted bg-pocket text-ink",
  illegal: "border-danger bg-danger text-on-danger",
};

/** A etiqueta do deck; um deck certo, ou de formato que o app não confere, não tem nenhuma. */
export function DeckTag({ status }: { status: DeckCheck["status"] }) {
  const t = useTranslations("Decks.status");
  if (status === "ok" || status === "unchecked") return null;
  return (
    <span
      data-deck-tag={status}
      className={`inline-block shrink-0 rounded-[5px] border px-2 text-sm leading-6 font-semibold ${TAGS[status]}`}
    >
      {t(status)}
    </span>
  );
}

/** O que uma carta infringe, junto dela; os motivos completos ficam no alto do deck. */
export function CardMark({ problems }: { problems: CardProblem[] }) {
  const t = useTranslations("Decks.marks");
  if (problems.length === 0) return null;
  return (
    <span
      data-card-problems
      className="flex items-start gap-1.5 text-sm leading-5 font-semibold text-danger"
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="mt-[3px] size-3.5 shrink-0"
      >
        <circle cx="8" cy="8" r="6.5" />
        <path d="M3.5 3.5l9 9" />
      </svg>
      <span className="min-w-0">
        {problems.map((problem) => (
          <span key={problem} className="block">
            {t(problem)}
          </span>
        ))}
      </span>
    </span>
  );
}

/** A pessoa não tem esta carta. Neutra: é uma informação, e não um problema do deck. */
export function OutsideMark() {
  const t = useTranslations("Decks.outside");
  return (
    <span
      data-card-outside
      className="flex items-start gap-1.5 text-sm leading-5 font-semibold text-muted"
    >
      <OutsideIcon />
      <span className="min-w-0">{t("mark")}</span>
    </span>
  );
}

/** Uma carta só no contorno. */
export function OutsideIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeDasharray="2.6 1.8"
      className="mt-[3px] size-3.5 shrink-0"
    >
      <rect x="3" y="1.5" width="10" height="13" rx="1.5" />
    </svg>
  );
}

/** Cada motivo, com o que fazer, e com que dados o deck foi conferido. */
export function DeckReport({
  format,
  check: { status, problems, missingData },
  cardsUpdatedAt,
}: {
  format: string;
  check: DeckCheck;
  cardsUpdatedAt: string | null;
}) {
  const t = useTranslations("Decks.status");
  const formatter = useFormatter();
  const formatName = useFormatName();
  const problemText = useProblemText(format);

  if (status === "unchecked") {
    return <p className="text-sm text-muted">{t("unchecked", { format: formatName(format) })}</p>;
  }
  return (
    <div className="space-y-2">
      {/* Fica sempre na página: adicionar ou retirar uma carta muda a situação, e isso é anunciado. */}
      <div role="status">
        {problems.length > 0 && (
          <ul aria-label={t("reasons")} className="space-y-1 break-words">
            {problems.map((problem) => (
              <li key={problem.code}>{problemText(problem)}</li>
            ))}
          </ul>
        )}
      </div>
      {missingData && <p>{t(isCommander(format) ? "missingCommander" : "missing")}</p>}
      {cardsUpdatedAt && (
        <p className="text-sm text-muted">
          {t("date", {
            // O dia do arquivo é o do Scryfall, igual em qualquer aparelho.
            date: formatter.dateTime(new Date(cardsUpdatedAt), {
              dateStyle: "long",
              timeZone: "UTC",
            }),
          })}
        </p>
      )}
    </div>
  );
}

function useProblemText(format: string) {
  const t = useTranslations("Decks");
  const formatter = useFormatter();
  const name = useFormatName()(format);

  return (problem: Problem) => {
    switch (problem.code) {
      case "tooFew":
        return t("problems.tooFew", {
          exact: String(isCommander(format)),
          missing: problem.limit - problem.count,
          limit: problem.limit,
        });
      case "tooMany":
      case "sideTooMany":
        return t(`problems.${problem.code}`, { ...problem, format: name });
      case "noCommander":
        return t("problems.noCommander");
      case "copies":
      case "restricted": {
        const cards = formatter.list(problem.cards.map((card) => t("status.count", card)));
        // "Repetida" só diz tudo quando o limite é uma cópia.
        const single = problem.cards.every(({ limit }) => limit === 1);
        if (problem.code === "copies" && !single) return t("problems.copiesOver", { cards });
        return t(`problems.${problem.code}`, { count: problem.cards.length, cards });
      }
      case "offColor":
        return t("problems.offColor", { cards: formatter.list(problem.cards) });
      default:
        return t(`problems.${problem.code}`, {
          count: problem.cards.length,
          format: name,
          cards: formatter.list(problem.cards),
        });
    }
  };
}

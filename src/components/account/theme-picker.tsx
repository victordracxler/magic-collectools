"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import {
  chooseTheme,
  isThemeWaiting,
  subscribeTheme,
  themeInUse,
} from "@/lib/offline/theme-choice";
import { THEMES, type Theme } from "@/lib/theme";

/** Troca a tela inteira de uma vez, com uma passagem breve (REQ-THE-05). */
function withTransition(change: () => void) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !document.startViewTransition) return change();
  // Uma nova troca interrompe a anterior, que então recusa esta promessa.
  document.startViewTransition(change).ready.catch(() => undefined);
}

/** As três opções de aparência da conta; a escolha vale na hora, com ou sem internet. */
export function ThemePicker({
  userId,
  labelHidden = false,
}: {
  userId: string;
  /** Quando o que abre o seletor já diz "Tema". */
  labelHidden?: boolean;
}) {
  const t = useTranslations("Theme");
  const name = useId();
  // Quem nunca escolheu já segue o sistema.
  const current = useSyncExternalStore<Theme>(
    subscribeTheme,
    () => themeInUse(userId) ?? "system",
    () => "system",
  );
  const waiting = useSyncExternalStore(subscribeTheme, isThemeWaiting, () => false);
  // A opção se marca logo; a página espera o começo da passagem.
  const [picked, setPicked] = useState<Theme>();

  function pick(theme: Theme) {
    setPicked(theme);
    withTransition(() =>
      flushSync(() => {
        chooseTheme(userId, theme);
        setPicked(undefined);
      }),
    );
  }

  return (
    <div>
      <fieldset>
        <legend className={labelHidden ? "sr-only" : "mb-1.5 text-sm font-medium text-muted"}>
          {t("label")}
        </legend>
        <div className="space-y-1.5">
          {THEMES.map((theme) => (
            <label
              key={theme}
              className="relative flex min-h-12 items-center gap-3 rounded-control px-2 py-1.5 has-checked:bg-pocket has-checked:font-semibold has-checked:inset-ring-3 has-checked:inset-ring-accent"
            >
              {/* Cobre a linha inteira, que é a área de toque e o contorno do foco. */}
              <input
                type="radio"
                name={name}
                checked={(picked ?? current) === theme}
                onChange={() => pick(theme)}
                className="absolute inset-0 size-full cursor-pointer appearance-none rounded-control"
              />
              <Sample theme={theme} />
              {t(theme)}
            </label>
          ))}
        </div>
      </fieldset>
      <div role="status">
        {waiting && <p className="mt-3 text-sm text-muted">{t("waiting")}</p>}
      </div>
    </div>
  );
}

/** Uma folha do fichário nas cores do tema. A do sistema junta as duas, cortadas na diagonal. */
function Sample({ theme }: { theme: Theme }) {
  return (
    <span
      aria-hidden="true"
      className="relative block h-9 w-12 shrink-0 overflow-hidden rounded-[6px] border border-muted"
    >
      {theme !== "obsidianChampagne" && <SampleSheet palette="collectorGallery" />}
      {theme !== "collectorGallery" && (
        <SampleSheet
          palette="obsidianChampagne"
          className={theme === "system" ? "[clip-path:polygon(100%_0,100%_100%,0_100%)]" : ""}
        />
      )}
    </span>
  );
}

function SampleSheet({
  palette,
  className = "",
}: {
  palette: Exclude<Theme, "system">;
  className?: string;
}) {
  return (
    <span data-palette={palette} className={`absolute inset-0 bg-background p-1 ${className}`}>
      <span className="flex h-full items-center justify-center gap-1 rounded-[3px] bg-sheet">
        <span className="h-4 w-3 rounded-[2px] bg-pocket" />
        <span className="h-4 w-3 rounded-[2px] bg-accent" />
      </span>
    </span>
  );
}

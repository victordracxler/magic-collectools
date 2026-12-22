"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { COLLECTION_CHANGED } from "@/lib/collection-client";
import type { ImageProgress } from "@/lib/offline/images";
import { syncCollection } from "@/lib/offline/sync";

import { formatSyncedAt } from "./format";

type Status = {
  running: boolean;
  failed: boolean;
  copy?: { syncedAt: string; images: ImageProgress };
};

/** Mantém no aparelho a cópia da coleção para consulta sem internet. */
export function CollectionSync({ userId }: { userId: string }) {
  const t = useTranslations("Offline");
  const locale = useLocale();
  const running = useRef<AbortController>(undefined);
  const again = useRef(false);
  const [status, setStatus] = useState<Status>({ running: true, failed: false });

  const sync = useCallback(async () => {
    // A que está em curso já pode ter lido a coleção antiga. É interrompida e dá lugar a outra, em
    // vez de segurar a alteração até centenas de imagens terminarem de baixar.
    if (running.current) {
      again.current = true;
      running.current.abort();
      return;
    }
    setStatus((current) => ({ ...current, running: true, failed: false }));
    let failed: boolean;
    do {
      again.current = false;
      running.current = new AbortController();
      failed = await syncCollection(userId, {
        signal: running.current.signal,
        onUpdate: (copy) => setStatus({ running: true, failed: false, copy }),
      }).then(
        () => false,
        () => true,
      );
    } while (again.current);
    running.current = undefined;
    setStatus((current) => ({ ...current, running: false, failed }));
  }, [userId]);

  useEffect(() => {
    const start = () => void sync();
    start();
    window.addEventListener("online", start);
    window.addEventListener(COLLECTION_CHANGED, start);
    return () => {
      window.removeEventListener("online", start);
      window.removeEventListener(COLLECTION_CHANGED, start);
      // Ao sair ou trocar de conta, não repete: apagaria a cópia de quem entrou.
      again.current = false;
      running.current?.abort();
    };
  }, [sync]);

  const { copy } = status;
  const missing = copy?.images.missing ?? 0;

  return (
    <section
      aria-label={t("copyTitle")}
      className="mt-12 space-y-1 border-t border-zinc-200 pt-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400"
    >
      {copy ? (
        <p>{t("copyReady", { date: formatSyncedAt(copy.syncedAt, locale) })}</p>
      ) : (
        status.running && <p>{t("copyRunning")}</p>
      )}
      <div role="status">{!status.running && status.failed && <p>{t("copyFailed")}</p>}</div>
      {copy && copy.images.total > 0 && (
        <p>
          {t("images", { ready: copy.images.total - missing, total: copy.images.total })}
          {!status.running && missing > 0 && ` ${t("imagesMissing", { missing })}`}
        </p>
      )}
      {!status.running && (status.failed || missing > 0) && (
        <button type="button" onClick={sync} className="min-h-11 underline underline-offset-4">
          {t("retry")}
        </button>
      )}
    </section>
  );
}

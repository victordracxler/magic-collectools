"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { textLinkClass } from "@/components/ui/button";

/** Registra o service worker e avisa quando há uma versão nova do app. */
export function ServiceWorker() {
  const t = useTranslations("Offline");
  const [update, setUpdate] = useState<{ apply: () => void }>();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const container = navigator.serviceWorker;

    if (process.env.NODE_ENV !== "production") {
      // Um service worker deixado pela versão de produção atrapalharia o `npm run dev`.
      void container.getRegistrations().then((all) => all.forEach((one) => one.unregister()));
      return;
    }

    const listeners = new AbortController();
    const { signal } = listeners;
    let registration: ServiceWorkerRegistration | undefined;
    let hadController = Boolean(container.controller);
    let accepted = false;

    const offer = (worker: ServiceWorker) =>
      setUpdate({
        apply: () => {
          accepted = true;
          worker.postMessage({ type: "SKIP_WAITING" });
        },
      });

    container.addEventListener(
      "controllerchange",
      () => {
        if (accepted) window.location.reload();
        // Outra aba aplicou a versão nova; esta não recarrega sozinha, para não perder formulários.
        else if (hadController) setUpdate({ apply: () => window.location.reload() });
        hadController = true;
      },
      { signal },
    );
    // O app instalado pode ficar dias aberto sem navegar.
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState === "visible") registration?.update().catch(() => undefined);
      },
      { signal },
    );

    container
      .register("/serwist/sw.js", { scope: "/" })
      .then((registered) => {
        if (signal.aborted) return;
        registration = registered;
        if (registered.waiting && container.controller) offer(registered.waiting);
        registered.addEventListener(
          "updatefound",
          () => {
            const worker = registered.installing;
            worker?.addEventListener("statechange", () => {
              if (worker.state === "installed" && container.controller) offer(worker);
            });
          },
          { signal },
        );
      })
      .catch(() => undefined); // sem service worker, o app continua funcionando com rede

    return () => listeners.abort();
  }, []);

  return (
    <div role="status" className="sticky bottom-(--bar-clear) z-20 px-4">
      {update && (
        <div className="mx-auto mb-4 flex w-fit flex-wrap items-center justify-center gap-x-4 rounded-sheet border border-line bg-sheet px-4 py-2 shadow-sheet">
          <span>{t("newVersion")}</span>
          <button type="button" onClick={update.apply} className={`${textLinkClass} font-semibold`}>
            {t("reload")}
          </button>
        </div>
      )}
    </div>
  );
}

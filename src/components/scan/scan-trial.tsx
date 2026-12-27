"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { Message } from "@/components/ui/message";
import { smallImage } from "@/lib/card-image";
import { displayName } from "@/lib/collection-view";
import { CameraError, openCamera, type CameraProblem } from "@/scan/camera";
import { openReader } from "@/scan/reader";

import { watchCards, type ReadReport, type SeenCard } from "./watch-cards";

type Problem = CameraProblem | "reader";
type Stage = { name: "idle"; problem?: Problem } | { name: "loading" | "scanning" };

/** Primeiro teste com cartas reais: mostra o que o app reconhece, sem gravar nada. */
export function ScanTrial() {
  const t = useTranslations("Scan");
  const format = useFormatter();
  const [stage, setStage] = useState<Stage>({ name: "idle" });
  const [progress, setProgress] = useState(0);
  const [reading, setReading] = useState<ReadReport["text"]>();
  const [connected, setConnected] = useState(true);
  const [seen, setSeen] = useState<SeenCard[]>([]);
  const [copied, setCopied] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const session = useRef<AbortController>(null);
  // Só entra no resultado copiado: mudar a tela a cada leitura não ajudaria quem testa.
  const effort = useRef({ reads: 0, busy: 0, elapsed: 0, size: "", unknown: new Set<string>() });

  const stop = () => session.current?.abort();
  useEffect(() => {
    // Em segundo plano, a câmera não pode continuar ligada.
    const pause = () => document.hidden && session.current?.abort();
    document.addEventListener("visibilitychange", pause);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      session.current?.abort();
    };
  }, []);

  async function start() {
    const current = new AbortController();
    const { signal } = current;
    session.current = current;
    setStage({ name: "loading" });
    signal.addEventListener("abort", () => setStage({ name: "idle" }));
    try {
      const closeCamera = await openCamera(video.current!);
      signal.addEventListener("abort", closeCamera);
      if (signal.aborted) closeCamera();
      const reader = await openReader(setProgress);
      signal.addEventListener("abort", reader.close);
      if (signal.aborted) reader.close();
      else {
        setStage({ name: "scanning" });
        const began = performance.now();
        signal.addEventListener("abort", () => {
          effort.current.elapsed += performance.now() - began;
        });
        await watchCards({
          video: video.current!,
          guide: guide.current!,
          reader,
          signal,
          onRead: ({ text, cost, known }) => {
            setReading(text);
            const total = effort.current;
            total.reads++;
            total.busy += cost;
            total.size = `${video.current!.videoWidth} × ${video.current!.videoHeight}`;
            if (!known && text.title.length > 0) total.unknown.add(text.title.join(" / "));
          },
          onConnection: setConnected,
          onCard: (card) => {
            navigator.vibrate?.(80);
            setCopied(false);
            setSeen((cards) => [card, ...cards]);
          },
        });
      }
    } catch (error) {
      if (signal.aborted) return;
      current.abort();
      setStage({ name: "idle", problem: error instanceof CameraError ? error.problem : "reader" });
    }
  }

  const seconds = (time: number) =>
    format.number(time / 1000, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const describe = ({ card, time }: SeenCard) =>
    t("trial.detail", {
      set: card.setCode.toUpperCase(),
      number: card.collectorNumber,
      language: card.language.toUpperCase(),
      seconds: seconds(time),
    });

  /** Vai para quem está testando mandar o resultado; só tem texto. */
  async function copy() {
    const lines = seen
      .toReversed()
      .map((one) =>
        [
          displayName(one.card),
          describe(one),
          one.card.sure ? "" : t("trial.unsure"),
          one.text.footer.join(" / "),
        ]
          .filter(Boolean)
          .join(" | "),
      );
    const { reads, busy, elapsed, size, unknown } = effort.current;
    const summary = t("trial.effort", {
      size,
      reads,
      average: seconds(reads > 0 ? busy / reads : 0),
      busy: seconds(busy),
      total: seconds(elapsed),
    });
    const missed = [...unknown].map((text) => t("trial.unknown", { text }));
    try {
      await navigator.clipboard.writeText([...lines, ...missed, summary].join("\n"));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const running = stage.name !== "idle";
  return (
    <div className="mx-auto max-w-md space-y-4">
      <p>{t("trial.intro")}</p>
      <div className="relative aspect-[4/5] overflow-hidden rounded-sheet bg-black">
        <video
          ref={video}
          playsInline
          muted
          aria-label={t("camera")}
          className={`size-full object-cover ${running ? "" : "invisible"}`}
        />
        <div
          ref={guide}
          className={`absolute top-1/2 left-1/2 aspect-[63/88] h-[88%] -translate-1/2 rounded-[5%/3.6%] border-3 ${
            running ? "border-white" : "border-white/40"
          }`}
        />
      </div>
      <Message role="alert">
        {stage.name === "idle" && stage.problem && t(`problems.${stage.problem}`)}
      </Message>
      <Message role="alert">{!connected && running && t("noAnswer")}</Message>
      <Message role="status">
        {stage.name === "loading" && t("loading", { percent: Math.round(progress * 100) })}
      </Message>
      {running ? (
        <Button onClick={stop} className="w-full">
          {t("stop")}
        </Button>
      ) : (
        <Button variant="primary" onClick={start} className="w-full">
          {t("start")}
        </Button>
      )}
      {stage.name === "scanning" && (
        <p className="min-h-10 text-sm break-words text-muted">
          {reading && reading.title.length > 0
            ? t("trial.reading", { text: reading.title.join(" / ") })
            : t("trial.nothing")}
        </p>
      )}
      {!running && reading && (
        <Button onClick={copy} className="w-full">
          {copied ? t("trial.copied") : t("trial.copy")}
        </Button>
      )}
      {seen.length > 0 && (
        <section aria-labelledby="vistas" className="space-y-3">
          <h2 id="vistas" className="text-lg font-semibold">
            {t("trial.seen", { count: seen.length })}
          </h2>
          <ol aria-live="polite" className="space-y-2">
            {seen.map((one, index) => (
              <li key={seen.length - index} className="flex items-center gap-3">
                <span className="w-14 shrink-0">
                  <CardPocket small>
                    <CardImage
                      sources={[
                        one.card.imageUrl && smallImage(one.card.imageUrl),
                        one.card.imageUrl,
                      ]}
                      alt=""
                    />
                  </CardPocket>
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{displayName(one.card)}</span>
                  <span className="block text-sm text-muted">{describe(one)}</span>
                  {!one.card.sure && (
                    <span className="block text-sm font-semibold">{t("trial.unsure")}</span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

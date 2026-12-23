import type { ReactNode } from "react";

/** Margens e largura máxima de toda página, iguais no cabeçalho e no conteúdo. */
export const pageWidthClass =
  "mx-auto w-full max-w-[1440px] px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] sm:px-[max(2rem,env(safe-area-inset-left),env(safe-area-inset-right))]";

export function PageMain({ children }: { children: ReactNode }) {
  return (
    <main className={`flex-1 pt-7 pb-[calc(var(--bar-clear)+2.5rem)] ${pageWidthClass}`}>
      {children}
    </main>
  );
}

/** Largura confortável para textos corridos e formulários, dentro de `PageMain`. */
export function ReadingWidth({ children }: { children: ReactNode }) {
  return <div className="max-w-[672px] space-y-6">{children}</div>;
}

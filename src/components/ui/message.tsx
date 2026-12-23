import type { ReactNode } from "react";

/**
 * Fica sempre na página para o leitor de tela anunciar a mudança. Vazia, não ocupa lugar: com
 * `contents`, nem a margem que o elemento de fora lhe daria.
 */
export function Message({ role, children }: { role: "status" | "alert"; children?: ReactNode }) {
  return (
    <div role={role} className="empty:contents">
      {children && (
        <div
          className={`max-w-[672px] rounded-control border bg-pocket p-3 ${
            role === "alert" ? "border-danger" : "border-line"
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

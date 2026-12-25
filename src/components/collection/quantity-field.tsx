"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";

/** O número digitado ou `null`, se não for inteiro ou passar do que a API aceita. */
export function parseQuantity(text: string, min: number) {
  const quantity = /^\d{1,4}$/.test(text.trim()) ? Number(text) : -1;
  return quantity >= min ? quantity : null;
}

/** Quantidade digitada ou ajustada de uma em uma. */
export function QuantityField({
  value,
  error,
  min = 0,
  onChange,
}: {
  value: string;
  error?: string;
  /** Até onde o botão de menos vai. */
  min?: number;
  /** Recebe a mudança a partir do valor atual: dois toques podem vir antes de a tela se atualizar. */
  onChange: (change: (current: string) => string) => void;
}) {
  const t = useTranslations("Collection");
  const step = (change: number) =>
    onChange((current) => {
      // Um item que já passa de 9999, pela soma de dois, não pode cair para zero aqui.
      const quantity = Number.parseInt(current, 10) || 0;
      return String(Math.max(min, quantity + change));
    });

  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <TextField
          label={t("fields.quantity")}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          error={error}
          onChange={(event) => {
            const typed = event.target.value;
            onChange(() => typed);
          }}
        />
      </div>
      {([-1, 1] as const).map((change) => (
        <Button
          key={change}
          aria-label={t(change < 0 ? "fields.less" : "fields.more")}
          onClick={() => step(change)}
          className="mt-[1.625rem] text-lg"
        >
          {change < 0 ? "−" : "+"}
        </Button>
      ))}
    </div>
  );
}

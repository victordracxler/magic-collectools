import type { ComponentProps } from "react";

const base =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-control px-4 font-semibold transition-colors duration-150 disabled:opacity-60 aria-disabled:opacity-60";

const variants = {
  /** A ação principal; uma por região. */
  primary: `${base} bg-accent text-on-accent`,
  outline: `${base} border border-muted enabled:hover:bg-pocket`,
  danger: `${base} bg-danger text-on-danger`,
};
export type ButtonVariant = keyof typeof variants;

/** Aparência de botão para um link que leva a uma ação. */
export const buttonClass = (variant: ButtonVariant) => variants[variant];

/** Ação ou link em forma de texto, com a mesma área de toque de um botão. */
export const textLinkClass =
  "inline-flex min-h-11 min-w-11 items-center underline underline-offset-4 disabled:opacity-60";

/** Uma opção entre outras, com `aria-pressed`. A escolhida tem contorno e peso, além da cor. */
export const optionClass =
  "min-h-11 rounded-control px-4 aria-pressed:bg-pocket aria-pressed:font-semibold aria-pressed:inset-ring-3 aria-pressed:inset-ring-accent";

export function Button({
  variant = "outline",
  className = "",
  ...button
}: { variant?: ButtonVariant } & ComponentProps<"button">) {
  return <button type="button" {...button} className={`${variants[variant]} ${className}`} />;
}

import { deckSize } from "@/lib/deck-rules";

/** Fios que ainda se distinguem; um deck maior aparece em proporção. */
const MAX_STRANDS = 250;

/** Cartas que cabem na largura toda: um deck de 60 sai menor que um de 100, com fios iguais. */
const FULL = 100;

/** Espaço entre dois tipos, na largura de uma carta. */
const GAP = 1.4;

/**
 * O deck visto de cima, dentro da caixa: cada carta é um fio, os comandantes vêm na frente, os tipos
 * ficam separados e o espaço vazio é o que falta. As cartas além do permitido saem na cor de alerta.
 * É um desenho do que os textos em volta já dizem.
 */
export function DeckEdge({
  format,
  commanders,
  types,
  className = "",
}: {
  format: string;
  /** Cópias dos comandantes. */
  commanders: number;
  /** Cópias de cada tipo, na ordem em que aparecem no deck. */
  types: { copies: number }[];
  className?: string;
}) {
  const size = deckSize(format);
  const copies = [commanders, ...types.map((type) => type.copies)].filter((one) => one > 0);
  const total = copies.reduce((sum, one) => sum + one, 0);
  const scale = Math.min(1, MAX_STRANDS / Math.max(total, 1));
  const sections = copies.map((one) => Math.ceil(one * scale));
  const count = sections.reduce((sum, copies) => sum + copies, 0);
  const allowed = size?.exact ? size.min * scale : Infinity;
  const slots = Math.max(count, size?.min ?? 0);
  const width = Math.max(slots, 1) + GAP * Math.max(0, sections.length - 1);

  const strands = sections.flatMap((length, section) => {
    const before = sections.slice(0, section).reduce((sum, one) => sum + one, 0);
    return Array.from({ length }, (_, index) => ({
      position: before + index,
      x: before + index + section * GAP,
      color:
        before + index >= allowed
          ? "fill-danger"
          : section === 0 && commanders > 0
            ? "fill-accent"
            : "fill-muted",
    }));
  });

  return (
    <div
      aria-hidden="true"
      data-deck-edge
      style={{ width: `${Math.min(100, Math.max(slots / FULL, 0.1) * 100)}%` }}
      className={`max-w-[30rem] rounded-[5px] border border-line bg-pocket px-1 pt-1 ${className}`}
    >
      <svg viewBox={`0 0 ${width} 10`} preserveAspectRatio="none" className="block size-full">
        {strands.map(({ position, x, color }) => (
          // A altura varia um pouco de carta para carta, como em um deck de verdade.
          <rect
            key={position}
            x={x + 0.14}
            y={((position * 7) % 5) * 0.28}
            width={0.72}
            height={10}
            className={color}
          />
        ))}
      </svg>
    </div>
  );
}

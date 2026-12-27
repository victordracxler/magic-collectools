import { describe, expect, it } from "vitest";

import { createPace, type Outcome } from "./pace";

const view = (level: number) => new Uint8Array(100).fill(level);
const TABLE = view(90);
const CARD = view(160);
const OTHER = view(30);

/**
 * Passa `seconds` olhando o que `look` mostra em cada instante, a cada 100 ms. Uma leitura leva 300 ms
 * e dá o que `outcome` disser. Devolve os instantes em que o leitor trabalhou.
 */
function watch(
  seconds: number,
  look: (now: number) => Uint8Array,
  outcome: (now: number) => Outcome,
) {
  const pace = createPace();
  const reads: number[] = [];
  for (let now = 0; now < seconds * 1000; now += 100) {
    if (!pace.shouldRead(look(now), now)) continue;
    reads.push(now);
    const end = now + 300;
    pace.finish(outcome(now), end, 300);
    now = end - 100;
  }
  return reads;
}

describe("createPace", () => {
  it("com a carta já reconhecida e parada, não lê de novo", () => {
    expect(
      watch(
        30,
        () => CARD,
        () => "counted",
      ),
    ).toEqual([0]);
  });

  it("com a moldura vazia, lê no máximo uma vez por segundo", () => {
    const reads = watch(
      10,
      () => TABLE,
      () => "empty",
    );
    expect(reads.length).toBeGreaterThanOrEqual(6);
    expect(reads.length).toBeLessThanOrEqual(10);
  });

  it("insiste mais em um texto que ainda não é de nenhuma carta, com descanso", () => {
    const reads = watch(
      10,
      () => CARD,
      () => "unknown",
    );
    expect(reads.length).toBeGreaterThanOrEqual(10);
    // Trabalha no máximo metade do tempo.
    expect(reads.length * 300).toBeLessThanOrEqual(5000);
  });

  it("no meio de uma confirmação, segue sem esperar", () => {
    const reads = watch(
      1,
      () => CARD,
      () => "confirming",
    );
    expect(reads).toEqual([0, 300, 600, 900]);
  });

  it("lê logo que outra carta entra no lugar", () => {
    const reads = watch(
      5,
      (now) => (now < 2000 ? CARD : OTHER),
      () => "counted",
    );
    expect(reads).toHaveLength(2);
    expect(reads[1]).toBeGreaterThanOrEqual(2000);
    expect(reads[1]).toBeLessThanOrEqual(2200);
  });

  it("espera a mão parar, mas não para sempre", () => {
    const shaking = (now: number) => ((now / 100) % 2 === 0 ? CARD : TABLE);
    const reads = watch(
      5,
      (now) => (now < 2000 ? OTHER : shaking(now)),
      () => "counted",
    );
    expect(reads[1]).toBeGreaterThanOrEqual(2500);
    expect(reads[1]).toBeLessThanOrEqual(3000);
  });

  it("um tremor pequeno não conta como mudança", () => {
    expect(
      watch(
        10,
        (now) => view(160 + ((now / 100) % 3)),
        () => "counted",
      ),
    ).toEqual([0]);
  });
});

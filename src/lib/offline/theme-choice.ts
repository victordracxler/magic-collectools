import { authClient } from "@/lib/auth-client";
import { asTheme, type Theme } from "@/lib/theme";

import { THEME_KEY } from "./theme-script";

/** Prazo de um envio. Sem ele, uma rede parada seguraria os próximos e a saída da conta. */
const SEND_TIMEOUT_MS = 8_000;

/** O tema em uso neste aparelho. Com `chosenAt`, na hora local, a conta ainda não o recebeu. */
type Choice = { userId: string; theme: Theme | null; chosenAt?: number };

// Vale com a página aberta, se o navegador recusar o armazenamento, e segura a aparência entre
// apagar o registro, ao sair, e a troca de página.
let memory: Choice | undefined;
let running: Promise<void> | undefined;
/** Pediram um envio com outro em curso, como quando a conexão volta antes de ele falhar. */
let again = false;
/** Quantas vezes o registro foi apagado ou mudou fora daqui; uma resposta de antes não vale mais. */
let resets = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function parse(saved: string | null): Choice | undefined {
  try {
    const { userId, theme, chosenAt } = JSON.parse(saved ?? "null") ?? {};
    if (typeof userId !== "string") return undefined;
    const known = asTheme(theme);
    if (known !== theme) return undefined;
    return { userId, theme: known, ...(typeof chosenAt === "number" && { chosenAt }) };
  } catch {
    return undefined;
  }
}

function read() {
  try {
    return parse(localStorage.getItem(THEME_KEY)) ?? memory;
  } catch {
    return memory;
  }
}

function save(choice: Choice) {
  memory = choice;
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(choice));
  } catch {
    // Sem armazenamento, vale só enquanto a página está aberta.
  }
}

function write(choice: Choice) {
  save(choice);
  notify();
}

const dropPending = () => {
  resets += 1;
  memory = memory && { userId: memory.userId, theme: memory.theme };
};

/** Avisa a cada mudança, inclusive as feitas em outra aba. */
export function subscribeTheme(onChange: () => void) {
  const onStorage = ({ key }: StorageEvent) => {
    if (key !== THEME_KEY && key !== null) return;
    dropPending();
    onChange();
  };
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** O tema desta conta no aparelho; `undefined` se o registro não é dela. Sem conta, o que houver. */
export function themeInUse(userId?: string) {
  const choice = read();
  return userId === undefined || choice?.userId === userId ? choice?.theme : undefined;
}

export const hasPendingTheme = () => read()?.chosenAt !== undefined;

/** A escolha espera conexão ou uma nova tentativa, e não um envio em curso. */
export const isThemeWaiting = () => hasPendingTheme() && !running;

/** Aplica a escolha neste aparelho e a envia à conta. */
export function chooseTheme(userId: string, theme: Theme) {
  save({ userId, theme, chosenAt: Date.now() });
  // Antes do aviso, para a tela não dizer que a escolha espera quando ela já está indo.
  void syncTheme();
  notify();
}

/** Passa a usar o tema que veio da conta, menos sobre uma escolha dela que ainda não foi enviada. */
export function adoptTheme(userId: string, theme: Theme | null) {
  const choice = read();
  if (choice?.userId === userId && (choice.chosenAt !== undefined || choice.theme === theme)) {
    return;
  }
  write({ userId, theme });
}

/** Apaga o registro do aparelho, menos o da conta que está entrando. */
export function forgetTheme({ except }: { except?: string } = {}) {
  if (except !== undefined && read()?.userId === except) return;
  dropPending();
  try {
    localStorage.removeItem(THEME_KEY);
  } catch {
    // Não havia onde guardar.
  }
}

/**
 * Envia a escolha pendente ou, se não há, pergunta à conta o tema que vale. Só um por vez; o que
 * for escolhido no meio vai em seguida. Nunca lança erro: o que falhar continua pendente.
 */
export function syncTheme(): Promise<void> {
  again = Boolean(running);
  running ??= run().finally(() => {
    running = undefined;
    notify();
  });
  return running;
}

const same = (one?: Choice, other?: Choice) =>
  one?.userId === other?.userId && one?.theme === other?.theme && one?.chosenAt === other?.chosenAt;

async function run() {
  for (;;) {
    const sent = read();
    if (!sent) return;
    const before = resets;
    again = false;
    const theme = await exchange(sent).catch(() => undefined);
    if (resets !== before && !hasPendingTheme()) return;
    // Se a pessoa escolheu outro no meio, a resposta já não vale, e o novo vai em seguida.
    if (same(read(), sent)) {
      if (theme === undefined && again) continue;
      if (theme !== undefined) write({ userId: sent.userId, theme });
      return;
    }
  }
}

/** O tema que ficou valendo na conta; `undefined` se ela não respondeu ou a sessão não é dela. */
async function exchange({ userId, theme, chosenAt }: Choice) {
  const signal = AbortSignal.timeout(SEND_TIMEOUT_MS);
  // A rota grava na conta da sessão, que pode já ser outra neste aparelho.
  const { data } = await authClient.getSession({ fetchOptions: { signal } });
  if (data?.user.id !== userId) return undefined;

  const response = await fetch("/api/conta/tema", {
    signal,
    ...(chosenAt !== undefined && {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ theme, elapsedMs: Date.now() - chosenAt }),
    }),
  });
  if (!response.ok) return undefined;
  return asTheme((await response.json()).theme);
}

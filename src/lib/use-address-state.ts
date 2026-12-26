import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Um estado que também fica no endereço, para recarregar e voltar o manterem. `read` e `write` são
 * funções fixas, de fora do componente.
 *
 * `refreshing`: a página está buscando dados novos com `router.refresh()`. Mudar o endereço nesse meio
 * faria o Next descartar esses dados ou recarregar a página inteira, então ele espera.
 */
export function useAddressState<State>(
  read: (params: URLSearchParams) => State,
  write: (state: State) => URLSearchParams,
  { refreshing = false }: { refreshing?: boolean } = {},
) {
  const params = useSearchParams();
  const [state, setState] = useState(() => read(new URLSearchParams(params)));

  // O endereço também muda por fora, como no menu. As mudanças feitas aqui voltam em `params` com
  // atraso e não podem desfazer o que a pessoa digitou nesse meio-tempo.
  const written = useRef([params.toString()]);
  useEffect(() => {
    const own = written.current.lastIndexOf(params.toString());
    if (own === -1) setState(read(new URLSearchParams(params)));
    else written.current.splice(0, own + 1);
  }, [params, read]);

  useEffect(() => {
    const update = () => {
      const query = write(state).toString();
      if (query === new URLSearchParams(window.location.search).toString()) return;
      written.current.push(query);
      window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
    };
    // Espera a digitação parar: o Safari limita quantas vezes o endereço pode mudar.
    const timer = refreshing ? undefined : setTimeout(update, 200);
    // Um clique pode levar a outra página, e mudar o endereço depois dele cancelaria a navegação.
    const beforeLeaving = ({ target }: MouseEvent) => {
      if (!refreshing || (target instanceof Element && target.closest("a"))) update();
    };
    document.addEventListener("click", beforeLeaving, { capture: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", beforeLeaving, { capture: true });
    };
  }, [state, write, refreshing]);

  return [state, setState] as const;
}

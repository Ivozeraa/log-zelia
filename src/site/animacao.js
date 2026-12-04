import { useEffect } from "react";

export const semMovimento = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
export const temObservador = () => typeof window !== "undefined" && "IntersectionObserver" in window;

/**
 * Revela com animação os elementos `.site-rv` dentro de `raiz` quando entram na tela.
 * Sem IntersectionObserver ou com movimento reduzido, nada fica escondido.
 */
export function useRevelar(raiz, dependencias = []) {
  useEffect(() => {
    const el = raiz.current;
    if (!el || !temObservador() || semMovimento()) return undefined;
    el.classList.add("site-animar");
    const observador = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("site-visivel"); observador.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    el.querySelectorAll(".site-rv:not(.site-visivel)").forEach((n) => observador.observe(n));
    return () => observador.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias);
}


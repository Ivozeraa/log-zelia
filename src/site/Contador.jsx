import { useEffect, useRef, useState } from "react";
import { semMovimento, temObservador } from "./animacao";

/** Número que conta de 0 até `valor` quando aparece na tela. */
export function Contador({ valor, duracao = 1200 }) {
  const ref = useRef(null);
  const animar = temObservador() && !semMovimento() && Number.isFinite(Number(valor));
  const [atual, setAtual] = useState(animar ? 0 : valor);

  useEffect(() => {
    if (!animar) return undefined;
    const alvo = Number(valor);
    let quadro;
    const observador = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      observador.disconnect();
      const inicio = performance.now();
      const passo = (agora) => {
        const t = Math.min(1, (agora - inicio) / duracao);
        setAtual(Math.round(alvo * (1 - (1 - t) ** 3)));
        if (t < 1) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    }, { threshold: 0.4 });
    if (ref.current) observador.observe(ref.current);
    return () => { observador.disconnect(); cancelAnimationFrame(quadro); };
  }, [animar, valor, duracao]);

  return <span ref={ref}>{animar ? atual : valor}</span>;
}

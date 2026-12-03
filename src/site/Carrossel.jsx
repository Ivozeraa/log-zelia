import { useEffect, useState } from "react";
import { FaChevronLeft, FaChevronRight, FaPause, FaPlay } from "react-icons/fa";
import { LinkSite } from "./LinkSite";

const TEMAS = {
  verde: { fundo: "linear-gradient(120deg,#14532d,#15803d 60%,#16a34a)", veu: "linear-gradient(90deg,rgba(20,83,45,.95) 0%,rgba(21,128,61,.7) 50%,rgba(21,128,61,.05) 100%)", claro: true },
  dourado: { fundo: "radial-gradient(circle at 80% 35%,#fde68a 0,transparent 38%),linear-gradient(120deg,#f59e0b,#fbbf24)", veu: "linear-gradient(90deg,rgba(245,158,11,.95) 0%,rgba(251,191,36,.75) 50%,rgba(251,191,36,.1) 100%)", claro: false },
  escuro: { fundo: "radial-gradient(circle at 85% 70%,rgba(34,197,94,.35) 0,transparent 40%),linear-gradient(120deg,#0f172a,#13261b)", veu: "linear-gradient(90deg,rgba(15,23,42,.92) 0%,rgba(15,23,42,.55) 60%,rgba(15,23,42,.2) 100%)", claro: true },
};

const calmo = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/** Carrossel de tela inteira. slides: [{id, chapeu, titulo, texto, botao_rotulo, botao_link, imagem, tema}]
 * Imagens ideais: 1920 × 640, com o assunto à direita (o texto fica à esquerda; no celular aparece o centro-direita). */
export function Carrossel({ slides, intervalo = 6000 }) {
  const total = slides.length;
  const [atual, setAtual] = useState(0);
  const [tocando, setTocando] = useState(() => !calmo());
  const i = total ? atual % total : 0;
  const ir = (n) => setAtual(((n % total) + total) % total);

  useEffect(() => {
    if (!tocando || total < 2) return undefined;
    const id = setInterval(() => setAtual((n) => (n + 1) % total), intervalo);
    return () => clearInterval(id);
  }, [tocando, total, intervalo]);

  return (
    <section id="inicio" aria-roledescription="carrossel" aria-label="Destaques da escola" className="relative h-[540px] overflow-hidden text-white md:h-[640px]">
      {slides.map((s, k) => {
        const tema = TEMAS[s.tema] || TEMAS.verde;
        const ativo = k === i;
        return (
          <div key={s.id} role="group" aria-roledescription="slide" aria-label={`${k + 1} de ${total}`} aria-hidden={String(!ativo)}
            className="site-slide absolute inset-0 flex items-center bg-cover bg-[position:70%_center]"
            style={{ opacity: ativo ? 1 : 0, transform: ativo ? "none" : "scale(1.04)", pointerEvents: ativo ? "auto" : "none",
              backgroundImage: s.imagem ? `${tema.veu},url(${s.imagem})` : tema.fundo }}>
            <div className="mx-auto w-full max-w-[1240px] px-6 pb-24">
              <div className="flex max-w-[640px] flex-col gap-4">
                {s.chapeu && <p className={`m-0 text-[15px] font-semibold ${tema.claro ? "text-green-200" : "text-amber-900"}`}>{s.chapeu}</p>}
                <h2 className={`m-0 font-montserrat text-4xl font-black leading-[1.05] sm:text-5xl md:text-6xl ${tema.claro ? "text-white" : "text-stone-900"}`}>{s.titulo}</h2>
                {s.texto && <p className={`m-0 text-lg leading-relaxed md:text-[19px] ${tema.claro ? "text-green-50" : "text-stone-900"}`}>{s.texto}</p>}
                {s.botao_link && s.botao_rotulo && (
                  <span className="flex flex-wrap gap-3">
                    <LinkSite href={s.botao_link} tabIndex={ativo ? 0 : -1}
                      className={`rounded-full px-6 py-4 font-extrabold no-underline ${tema.claro ? "bg-amber-400 text-stone-900" : "bg-stone-900 text-white"}`}>
                      {s.botao_rotulo}
                    </LinkSite>
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
      {total > 1 && (
        <div className="absolute inset-x-0 bottom-20 z-[2] md:bottom-24">
          <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-6">
            <span className="flex flex-1 gap-2">
              {slides.map((s, k) => (
                <button key={s.id} type="button" aria-label={`Ir para o slide ${k + 1}`} aria-current={String(k === i)} onClick={() => ir(k)}
                  className={`h-3 cursor-pointer rounded-full border-0 shadow-[0_0_0_1px_rgba(0,0,0,.15)] transition-all ${k === i ? "w-10 bg-white" : "w-3 bg-white/55"}`} />
              ))}
            </span>
            {[
              { rotulo: tocando ? "Pausar carrossel" : "Tocar carrossel", acao: () => setTocando((t) => !t), icone: tocando ? <FaPause /> : <FaPlay /> },
              { rotulo: "Slide anterior", acao: () => ir(i - 1), icone: <FaChevronLeft /> },
              { rotulo: "Próximo slide", acao: () => ir(i + 1), icone: <FaChevronRight /> },
            ].map((b) => (
              <button key={b.rotulo} type="button" aria-label={b.rotulo} onClick={b.acao}
                className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-0 bg-white/90 text-slate-900 shadow-lg">
                {b.icone}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

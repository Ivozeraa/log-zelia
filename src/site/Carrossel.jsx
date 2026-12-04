import { useEffect, useState } from "react";
import { FaChevronLeft, FaChevronRight, FaPause, FaPlay } from "react-icons/fa";
import { LinkSite } from "./LinkSite";
import { semMovimento } from "./animacao";

const TEMAS = {
  verde: { fundo: "linear-gradient(120deg,#14532d,#15803d 60%,#16a34a)", veu: "linear-gradient(90deg,rgba(20,83,45,.95) 0%,rgba(21,128,61,.7) 50%,rgba(21,128,61,.05) 100%)", claro: true },
  dourado: { fundo: "radial-gradient(circle at 80% 35%,#fde68a 0,transparent 38%),linear-gradient(120deg,#f59e0b,#fbbf24)", veu: "linear-gradient(90deg,rgba(245,158,11,.95) 0%,rgba(251,191,36,.75) 50%,rgba(251,191,36,.1) 100%)", claro: false },
  escuro: { fundo: "radial-gradient(circle at 85% 70%,rgba(34,197,94,.35) 0,transparent 40%),linear-gradient(120deg,#0f172a,#13261b)", veu: "linear-gradient(90deg,rgba(15,23,42,.92) 0%,rgba(15,23,42,.55) 60%,rgba(15,23,42,.2) 100%)", claro: true },
};

/**
 * Carrossel de tela inteira. slides: [{id, chapeu, titulo, texto, botao_rotulo, botao_link, imagem, tema}]
 * Imagens ideais: 1920 × 640, com o assunto à direita (o texto fica à esquerda; no celular aparece o centro-direita).
 * Passa sozinho a cada `intervalo` ms; para enquanto o mouse ou o foco estão nele.
 */
export function Carrossel({ slides, intervalo = 3000 }) {
  const total = slides.length;
  const [atual, setAtual] = useState(0);
  const [tocando, setTocando] = useState(() => !semMovimento());
  const [segurando, setSegurando] = useState(false);
  const i = total ? atual % total : 0;
  const rodando = tocando && !segurando && total > 1;
  const ir = (n) => setAtual(((n % total) + total) % total);

  useEffect(() => {
    if (!rodando) return undefined;
    const id = setTimeout(() => setAtual((n) => (n + 1) % total), intervalo);
    return () => clearTimeout(id);
  }, [rodando, total, intervalo, atual]);

  return (
    <section id="inicio" aria-roledescription="carrossel" aria-label="Destaques da escola"
      onMouseEnter={() => setSegurando(true)} onMouseLeave={() => setSegurando(false)}
      onFocus={() => setSegurando(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSegurando(false); }}
      className={`relative h-[500px] overflow-hidden bg-green-950 text-white sm:h-[560px] md:h-[640px] ${rodando ? "" : "site-pausado"}`}>
      {slides.map((s, k) => {
        const tema = TEMAS[s.tema] || TEMAS.verde;
        const ativo = k === i;
        return (
          <div key={s.id} role="group" aria-roledescription="slide" aria-label={`${k + 1} de ${total}`} aria-hidden={String(!ativo)}
            className="site-slide absolute inset-0 flex items-center" style={{ opacity: ativo ? 1 : 0, pointerEvents: ativo ? "auto" : "none" }}>
            <div aria-hidden="true" className="site-fundo absolute inset-0 bg-cover dark:brightness-[.88] bg-[position:70%_center]"
              style={{ backgroundImage: s.imagem ? `${tema.veu},url(${s.imagem})` : tema.fundo }} />
            <div className="relative mx-auto w-full max-w-[1240px] px-5 pb-24 sm:px-6">
              <div className="flex max-w-[640px] flex-col gap-3 sm:gap-4">
                {s.chapeu && <p className={`site-entra m-0 text-sm font-semibold sm:text-[15px] ${tema.claro ? "text-green-200" : "text-amber-900"}`}>{s.chapeu}</p>}
                <h2 style={{ "--atraso": "80ms" }} className={`site-entra m-0 font-montserrat text-[34px] font-black leading-[1.05] sm:text-5xl md:text-6xl ${tema.claro ? "text-white" : "text-stone-900"}`}>{s.titulo}</h2>
                {s.texto && <p style={{ "--atraso": "160ms" }} className={`site-entra m-0 text-base leading-relaxed sm:text-lg md:text-[19px] ${tema.claro ? "text-green-50" : "text-stone-900"}`}>{s.texto}</p>}
                {s.botao_link && s.botao_rotulo && (
                  <span style={{ "--atraso": "240ms" }} className="site-entra mt-1 flex flex-wrap gap-3">
                    <LinkSite href={s.botao_link} tabIndex={ativo ? 0 : -1}
                      className={`rounded-full px-6 py-3.5 font-extrabold no-underline shadow-lg transition hover:-translate-y-0.5 sm:py-4 ${tema.claro ? "bg-amber-400 text-stone-900 hover:bg-amber-300" : "bg-stone-900 text-white hover:bg-stone-800"}`}>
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
          <div className="mx-auto flex max-w-[1240px] items-center gap-2 px-5 sm:gap-3 sm:px-6">
            <span className="flex flex-1 gap-2">
              {slides.map((s, k) => (
                <button key={s.id} type="button" aria-label={`Ir para o slide ${k + 1}`} aria-current={String(k === i)} onClick={() => ir(k)}
                  className={`relative h-2.5 cursor-pointer overflow-hidden rounded-full border-0 bg-white/40 shadow-[0_0_0_1px_rgba(0,0,0,.12)] transition-all ${k === i ? "w-12" : "w-2.5 hover:bg-white/70"}`}>
                  {k === i && <span key={`${atual}-${rodando}`} aria-hidden="true" className="site-progresso absolute inset-0 rounded-full bg-white" style={{ "--duracao": `${intervalo}ms` }} />}
                </button>
              ))}
            </span>
            {[
              { rotulo: tocando ? "Pausar carrossel" : "Tocar carrossel", acao: () => setTocando((t) => !t), icone: tocando ? <FaPause /> : <FaPlay /> },
              { rotulo: "Slide anterior", acao: () => ir(i - 1), icone: <FaChevronLeft /> },
              { rotulo: "Próximo slide", acao: () => ir(i + 1), icone: <FaChevronRight /> },
            ].map((b) => (
              <button key={b.rotulo} type="button" aria-label={b.rotulo} onClick={b.acao}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-white/90 text-slate-900 shadow-lg transition hover:scale-105 hover:bg-white sm:h-12 sm:w-12">
                {b.icone}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

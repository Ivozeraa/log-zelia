import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FaTimes } from "react-icons/fa";

// Quantas janelas estão abertas: a rolagem da página só volta quando todas
// fecham (há janelas dentro de janelas, como a confirmação sobre o detalhe).
let janelasAbertas = 0;
const travarRolagem = () => {
  janelasAbertas += 1;
  document.body.style.overflow = "hidden";
};
const liberarRolagem = () => {
  janelasAbertas = Math.max(0, janelasAbertas - 1);
  if (janelasAbertas === 0) document.body.style.overflow = "";
};

export const Modal = ({ isOpen, onClose, children, title }) => {
  // "presente" mantém a janela montada durante a animação de saída.
  const [presente, setPresente] = useState(isOpen);
  const [animate, setAnimate] = useState(false);
  const show = isOpen || presente;

  useEffect(() => {
    if (!isOpen) {
      const saida = setTimeout(() => setAnimate(false), 0);
      const desmontar = setTimeout(() => setPresente(false), 200);
      return () => { clearTimeout(saida); clearTimeout(desmontar); };
    }
    travarRolagem();
    const entrada = setTimeout(() => { setPresente(true); setAnimate(true); }, 10);
    return () => { clearTimeout(entrada); liberarRolagem(); };
  }, [isOpen]);

  // Esc fecha a janela (atalho comum de teclado).
  useEffect(() => {
    if (!isOpen || !onClose) return undefined;
    const aoTeclar = (evento) => { if (evento.key === "Escape") onClose(); };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [isOpen, onClose]);

  if (!show) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] h-[100dvh] w-full min-h-0">
      <div
        onClick={onClose}
        className={`absolute inset-0 z-[9998] bg-black/50 backdrop-blur-sm transition-opacity duration-200 ${animate ? "opacity-100" : "opacity-0"}`}
      />

      <div
        className="relative z-[9999] flex h-full w-full items-start justify-center overflow-y-auto overscroll-contain px-2 py-2 sm:px-4 sm:py-6 sm:items-center"
        style={{
          WebkitOverflowScrolling: "touch",
          paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))",
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || undefined}
          onClick={(event) => event.stopPropagation()}
          className={`my-auto flex w-[calc(100vw-1rem)] min-w-0 max-w-[56rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-950 sm:w-full transform transition-all duration-200 ${animate ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"}`}
          style={{
            maxHeight: "calc(100dvh - 1rem)",
            height: "auto",
          }}
        >
          {title && (
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-700 sm:px-6 sm:py-4">
              <h2 className="min-w-0 truncate text-lg font-semibold text-slate-900 dark:text-white sm:text-2xl">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar modal"
                className="shrink-0 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <FaTimes />
              </button>
            </div>
          )}
          <div
            className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-3 sm:px-6 sm:pb-6 sm:pt-4 [&_input]:text-base [&_textarea]:text-base"
            style={{
              WebkitOverflowScrolling: "touch",
              scrollPaddingBottom: "120px",
            }}
            onFocusCapture={(event) => {
              const target = event.target;
              if (!target || typeof target.scrollIntoView !== "function") return;

              // No iOS, o teclado abre de forma assíncrona. Esperamos o início
              // da animação e depois levamos o campo para uma área segura.
              window.setTimeout(() => {
                target.scrollIntoView({
                  block: "center",
                  inline: "nearest",
                  behavior: "smooth",
                });
              }, 180);
            }}
          >
            <div className="min-w-0 w-full">{children}</div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

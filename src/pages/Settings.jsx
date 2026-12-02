import { FaAdjust, FaFont, FaKeyboard, FaLink, FaMoon, FaRunning, FaTextWidth, FaUndo } from "react-icons/fa";
import { useTheme } from "../hooks/useTheme";
import { useAcessibilidade } from "../hooks/useAcessibilidade";
import { TAMANHOS_TEXTO } from "../acessibilidade";

import { PageTitle } from "../components/ui/PageTitle";
import { ConfigSwitch } from "../components/ui/ConfigSwitch";

function Secao({ titulo, descricao, acao, children }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby={`secao-${titulo}`}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id={`secao-${titulo}`} className="text-lg font-bold text-slate-900 dark:text-white">{titulo}</h2>
          {descricao && <p className="text-sm text-slate-500 dark:text-slate-400">{descricao}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Escolha do tamanho do texto, com uma amostra de cada opção. */
function TamanhoTexto({ valor, onChange }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300" aria-hidden="true"><FaFont /></span>
        <div>
          <p id="rotulo-tamanho-texto" className="text-sm font-semibold text-slate-900 dark:text-slate-100">Tamanho do texto</p>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Aumenta letras, botões e espaços de todo o sistema neste aparelho.</p>
        </div>
      </div>
      <div role="radiogroup" aria-labelledby="rotulo-tamanho-texto" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TAMANHOS_TEXTO.map((t) => {
          const ativo = valor === t.valor;
          return (
            <button
              key={t.valor}
              type="button"
              role="radio"
              aria-checked={ativo}
              onClick={() => onChange(t.valor)}
              className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-3 transition ${ativo
                ? "border-green-600 bg-green-50 text-green-800 ring-2 ring-green-600/20 dark:border-green-500 dark:bg-green-950/40 dark:text-green-200"
                : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"}`}
            >
              {/* amostra em px fixo: mostra a diferença sem depender da escala atual */}
              <span className="font-semibold leading-none" style={{ fontSize: `${Math.round(18 * t.escala)}px` }} aria-hidden="true">Aa</span>
              <span className="text-xs font-medium">{t.rotulo}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const Settings = () => {
  const { theme, toggleTheme } = useTheme();
  const { prefs, alterar, restaurar, personalizado } = useAcessibilidade();
  const alternar = (campo) => () => alterar(campo, !prefs[campo]);

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <PageTitle
        title="Configurações"
        subtitle="Ajuste a aparência e a acessibilidade do sistema. As escolhas valem para este aparelho."
      />

      <Secao titulo="Aparência">
        <ConfigSwitch icon={FaMoon} title="Modo escuro" description="Fundo escuro, mais confortável à noite e em ambientes com pouca luz." active={theme === "dark"} onClick={toggleTheme} />
      </Secao>

      <Secao
        titulo="Acessibilidade"
        descricao="Recursos para ler e usar o sistema com mais conforto."
        acao={personalizado && (
          <button type="button" onClick={restaurar} className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold text-green-700 transition hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950/40">
            <FaUndo className="text-xs" aria-hidden="true" /> Restaurar padrão
          </button>
        )}
      >
        <TamanhoTexto valor={prefs.tamanhoTexto} onChange={(v) => alterar("tamanhoTexto", v)} />
        <ConfigSwitch icon={FaAdjust} title="Alto contraste" description="Textos secundários e bordas mais fortes, mais fáceis de distinguir." active={prefs.altoContraste} onClick={alternar("altoContraste")} />
        <ConfigSwitch icon={FaTextWidth} title="Espaçamento de texto ampliado" description="Mais espaço entre letras, palavras e linhas. Ajuda na leitura, inclusive para quem tem dislexia." active={prefs.espacamentoTexto} onClick={alternar("espacamentoTexto")} />
        <ConfigSwitch icon={FaLink} title="Sublinhar links" description="Deixa os links do conteúdo sublinhados, sem depender só da cor." active={prefs.sublinharLinks} onClick={alternar("sublinharLinks")} />
        <ConfigSwitch icon={FaKeyboard} title="Destacar o foco do teclado" description="Contorno bem visível no item selecionado ao navegar com Tab." active={prefs.focoDestacado} onClick={alternar("focoDestacado")} />
        <ConfigSwitch icon={FaRunning} title="Reduzir animações" description="Desliga transições e movimentos da interface." active={prefs.reduzirAnimacoes} onClick={alternar("reduzirAnimacoes")} />
      </Secao>
    </div>
  );
};

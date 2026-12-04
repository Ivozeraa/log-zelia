import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  carregarProcessoCompleto,
  listarDocumentosDoProcesso,
  listarProcessos,
  listarSnapshots,
  calcularClassificacao,
} from "../services/selecaoService";
import { calcularMedias } from "../utils/selecao/regras";
import { situacaoDocumental } from "../utils/selecao/documentos";
import { ConfiguracaoInvalidaError } from "../utils/selecao/classificacao";

// Cache em memória (vale enquanto a aba está aberta). Ao voltar para a Seleção,
// a tela aparece na hora com o que já foi carregado e se atualiza em segundo plano.
const cacheProcessos = new Map(); // escolaId -> processos
const cacheProcesso = new Map(); // processoId -> { estrutura, candidatos, documentos, snapshots, escolasOrigem }

/** Só para testes. */
export function limparCacheSelecao() {
  cacheProcessos.clear();
  cacheProcesso.clear();
}

export function useProcessos(escolaId) {
  const [processos, setProcessos] = useState(() => cacheProcessos.get(escolaId) || []);
  const [loading, setLoading] = useState(() => !cacheProcessos.has(escolaId));
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    const emCache = cacheProcessos.get(escolaId);
    if (emCache) setProcessos(emCache);
    setLoading(!emCache);
    setError(null);
    try {
      const lista = await listarProcessos(escolaId);
      cacheProcessos.set(escolaId, lista);
      setProcessos(lista);
    } catch (e) {
      setError(e.message);
      if (!emCache) setProcessos([]);
    } finally {
      setLoading(false);
    }
  }, [escolaId]);

  useEffect(() => { void reload(); }, [reload]);
  return { processos, loading, error, reload };
}

/** Carrega estrutura, candidatos, documentos e snapshots de um processo (uma chamada) e deriva as situações. */
export function useProcessoSelecao(processoId) {
  const inicial = cacheProcesso.get(processoId);
  const [estrutura, setEstrutura] = useState(inicial?.estrutura ?? null);
  const [candidatos, setCandidatos] = useState(inicial?.candidatos ?? []);
  const [documentos, setDocumentos] = useState(inicial?.documentos ?? []);
  const [snapshots, setSnapshots] = useState(inicial?.snapshots ?? []);
  const [escolasOrigem, setEscolasOrigem] = useState(inicial?.escolasOrigem ?? []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const ticket = useRef(0);
  // De qual processo são os dados que estão no estado (para não gravar no cache errado).
  const dadosDe = useRef(inicial ? processoId : null);

  const aplicar = useCallback((dados) => {
    setEstrutura(dados?.estrutura ?? null);
    setCandidatos(dados?.candidatos ?? []);
    setDocumentos(dados?.documentos ?? []);
    setSnapshots(dados?.snapshots ?? []);
    setEscolasOrigem(dados?.escolasOrigem ?? []);
  }, []);

  const reload = useCallback(async () => {
    const meu = ++ticket.current;
    if (!processoId) {
      dadosDe.current = null;
      aplicar(null);
      setLoading(false);
      return;
    }
    const emCache = cacheProcesso.get(processoId);
    if (emCache) { aplicar(emCache); dadosDe.current = processoId; }
    else if (dadosDe.current !== processoId) { aplicar(null); dadosDe.current = null; }
    setLoading(!emCache);
    setError(null);
    try {
      const dados = await carregarProcessoCompleto(processoId);
      if (meu !== ticket.current) return;
      // null: processo inexistente ou sem permissão (ex.: preferência antiga); a página escolhe outro.
      if (dados) cacheProcesso.set(processoId, dados); else cacheProcesso.delete(processoId);
      aplicar(dados);
      dadosDe.current = dados ? processoId : null;
    } catch (err) {
      if (meu === ticket.current) setError(err.message);
    } finally {
      if (meu === ticket.current) setLoading(false);
    }
  }, [processoId, aplicar]);

  // Mantém o cache em dia com as alterações locais (cadastros, correções, documentos).
  useEffect(() => {
    if (processoId && dadosDe.current === processoId && estrutura) {
      cacheProcesso.set(processoId, { estrutura, candidatos, documentos, snapshots, escolasOrigem });
    }
  }, [processoId, estrutura, candidatos, documentos, snapshots, escolasOrigem]);

  useEffect(() => { void reload(); }, [reload]);

  const docsPorCandidato = useMemo(() => {
    const mapa = {};
    for (const d of documentos) (mapa[d.candidato_id] ||= []).push(d);
    return mapa;
  }, [documentos]);

  const documentacao = useMemo(() => {
    if (!estrutura) return {};
    return Object.fromEntries(
      candidatos.map((c) => [
        c.id,
        situacaoDocumental({ tipos: estrutura.tiposDocumento, documentos: docsPorCandidato[c.id], modalidadeCodigo: c.modalidade_codigo }),
      ]),
    );
  }, [candidatos, docsPorCandidato, estrutura]);

  const medias = useMemo(() => {
    const regras = estrutura?.processo?.regras;
    return Object.fromEntries(candidatos.map((c) => [c.id, calcularMedias(c.notas, regras)]));
  }, [candidatos, estrutura]);

  // Classificação em tempo real (prévia): recalcula a cada cadastro ou correção.
  const previa = useMemo(() => {
    if (!estrutura || !estrutura.cursos.length) return { resultado: null, erro: null };
    try {
      return { resultado: calcularClassificacao(estrutura, candidatos), erro: null };
    } catch (e) {
      return { resultado: null, erro: e instanceof ConfiguracaoInvalidaError ? e.message : `Erro ao classificar: ${e.message}` };
    }
  }, [estrutura, candidatos]);

  const atualizarCandidatoLocal = useCallback((c) => {
    setCandidatos((atual) => {
      const existe = atual.some((x) => x.id === c.id);
      return existe ? atual.map((x) => (x.id === c.id ? c : x)) : [...atual, c].sort((a, b) => a.numero_inscricao - b.numero_inscricao);
    });
  }, []);

  const removerCandidatoLocal = useCallback((id) => {
    setCandidatos((atual) => atual.filter((x) => x.id !== id));
    setDocumentos((atual) => atual.filter((d) => d.candidato_id !== id));
  }, []);

  const atualizarDocumentosLocal = useCallback((docs) => {
    setDocumentos((atual) => {
      const mapa = new Map(atual.map((d) => [d.id, d]));
      for (const d of docs) mapa.set(d.id, { ...mapa.get(d.id), ...d });
      return [...mapa.values()];
    });
  }, []);

  const recarregarDocumentos = useCallback(async () => {
    if (processoId) setDocumentos(await listarDocumentosDoProcesso(processoId));
  }, [processoId]);

  const salvarEscolaLocal = useCallback((escola) => {
    setEscolasOrigem((atual) => {
      const lista = atual.some((x) => x.id === escola.id) ? atual.map((x) => (x.id === escola.id ? escola : x)) : [...atual, escola];
      return lista.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    });
  }, []);

  const removerEscolaLocal = useCallback((id) => {
    setEscolasOrigem((atual) => atual.filter((x) => x.id !== id));
  }, []);

  const recarregarSnapshots = useCallback(async () => {
    if (processoId) setSnapshots(await listarSnapshots(processoId));
  }, [processoId]);

  return {
    estrutura, candidatos, documentos, docsPorCandidato, documentacao, medias, snapshots, previa, escolasOrigem,
    loading, error, reload, atualizarCandidatoLocal, removerCandidatoLocal, atualizarDocumentosLocal,
    recarregarDocumentos, recarregarSnapshots, salvarEscolaLocal, removerEscolaLocal,
  };
}

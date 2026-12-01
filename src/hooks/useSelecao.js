import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  carregarEstrutura,
  listarCandidatos,
  listarDocumentosDoProcesso,
  listarProcessos,
  listarSnapshots,
  listarEscolasOrigem,
  calcularClassificacao,
} from "../services/selecaoService";
import { calcularMedias } from "../utils/selecao/regras";
import { situacaoDocumental } from "../utils/selecao/documentos";
import { ConfiguracaoInvalidaError } from "../utils/selecao/classificacao";

export function useProcessos(escolaId) {
  const [processos, setProcessos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProcessos(await listarProcessos(escolaId));
    } catch (e) {
      setError(e.message);
      setProcessos([]);
    } finally {
      setLoading(false);
    }
  }, [escolaId]);

  useEffect(() => { void reload(); }, [reload]);
  return { processos, loading, error, reload };
}

/** Carrega estrutura, candidatos, documentos e snapshots de um processo e deriva as situações. */
export function useProcessoSelecao(processoId) {
  const [estrutura, setEstrutura] = useState(null);
  const [candidatos, setCandidatos] = useState([]);
  const [documentos, setDocumentos] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [escolasOrigem, setEscolasOrigem] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const ticket = useRef(0);

  const reload = useCallback(async () => {
    if (!processoId) {
      setEstrutura(null); setCandidatos([]); setDocumentos([]); setSnapshots([]); setEscolasOrigem([]);
      return;
    }
    const meu = ++ticket.current;
    setLoading(true);
    setError(null);
    try {
      const [e, c, d, s] = await Promise.all([
        carregarEstrutura(processoId),
        listarCandidatos(processoId),
        listarDocumentosDoProcesso(processoId),
        listarSnapshots(processoId),
      ]);
      if (meu !== ticket.current) return;
      setEstrutura(e); setCandidatos(c); setDocumentos(d); setSnapshots(s);
      // Lista de escolas de origem: não impede o uso do processo se falhar.
      listarEscolasOrigem(e.processo.escola_id)
        .then((lista) => { if (meu === ticket.current) setEscolasOrigem(lista); })
        .catch((err) => console.error("Escolas de origem indisponíveis:", err));
    } catch (err) {
      if (meu === ticket.current) setError(err.message);
    } finally {
      if (meu === ticket.current) setLoading(false);
    }
  }, [processoId]);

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

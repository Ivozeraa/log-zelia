/**
 * Motor de classificação do processo seletivo.
 *
 * Regras (Edital EEEP 2027 + decisões da equipe registradas na entrega):
 *  1. Média = soma das notas lançadas ÷ quantidade de notas lançadas (ordena pelo valor exato).
 *  2. Desempate: idade (mais velho) → média de LP → média de MAT; persistindo, ordem de
 *     inscrição com sinalização para decisão da comissão.
 *  3. Preenchimento por curso, na ordem configurada das modalidades (cotas primeiro).
 *  4. Cotista não selecionado na cota disputa a ampla configurada em `concorrer_ampla_em`
 *     (PCD → Ampla Pública) ou, se vazio, a ampla da sua rede de origem.
 *  5. Vagas não preenchidas são remanejadas conforme `remanejar_sobra_para`.
 *  6. Quem não for selecionado entra na lista de espera de cada modalidade que disputou.
 *
 * Só concorrem inscrições "deferidas" com ao menos uma nota lançada.
 * Função pura: mesma entrada ⇒ mesmo resultado. Nada é publicado aqui.
 */
import {
  MOTOR_VERSAO,
  calcularMedias,
  compararCandidatos,
  descreverCriterio,
  mergeRegras,
  CRITERIOS,
} from "./regras.js";

export class ConfiguracaoInvalidaError extends Error {}

function destinoAmpla(candidato, modalidadeCota, modalidadesPorCodigo) {
  if (modalidadeCota.concorrer_ampla_em) return modalidadeCota.concorrer_ampla_em;
  const ampla = Object.values(modalidadesPorCodigo).find(
    (m) => m.tipo === "ampla" && m.rede === candidato.rede_origem,
  );
  return ampla?.codigo || null;
}

export function validarConfiguracao(modalidades) {
  const erros = [];
  const porCodigo = Object.fromEntries(modalidades.map((m) => [m.codigo, m]));
  const ordem = (codigo) => porCodigo[codigo]?.ordem_preenchimento ?? Infinity;

  for (const m of modalidades) {
    if (m.remanejar_sobra_para) {
      if (!porCodigo[m.remanejar_sobra_para]) {
        erros.push(`${m.nome}: destino de remanejamento "${m.remanejar_sobra_para}" não existe.`);
      } else if (ordem(m.remanejar_sobra_para) <= m.ordem_preenchimento) {
        erros.push(`${m.nome}: a modalidade que recebe as sobras precisa ser preenchida depois dela.`);
      }
    }
    if (m.tipo === "cota") {
      const destinos = m.concorrer_ampla_em
        ? [m.concorrer_ampla_em]
        : modalidades.filter((x) => x.tipo === "ampla").map((x) => x.codigo);
      for (const d of destinos) {
        if (!porCodigo[d]) erros.push(`${m.nome}: ampla de destino "${d}" não existe.`);
        else if (ordem(d) <= m.ordem_preenchimento) {
          erros.push(`${m.nome}: as cotas precisam ser preenchidas antes da ampla "${porCodigo[d].nome}".`);
        }
      }
    }
    if (m.tipo === "ampla" && !m.rede) erros.push(`${m.nome}: ampla concorrência precisa de uma rede.`);
  }
  return erros;
}

function motivoNaoConcorre(c) {
  if (c.situacao_inscricao === "em_analise") return "Inscrição ainda em análise (não deferida).";
  if (c.situacao_inscricao === "indeferida") return `Inscrição indeferida${c.motivo_situacao ? `: ${c.motivo_situacao}` : "."}`;
  if (c.situacao_inscricao === "desistente") return "Candidato desistente.";
  if (!c.calc.quantidade) return "Nenhuma nota lançada.";
  return null;
}

function resumoCandidato(c, regras) {
  const casas = mergeRegras(regras).casas_decimais_exibicao;
  return {
    candidato_id: c.id,
    numero_inscricao: c.numero_inscricao,
    nome: c.nome,
    data_nascimento: c.data_nascimento,
    modalidade_inscricao: c.modalidade_codigo,
    rede_origem: c.rede_origem,
    escola_origem: c.escola_origem || null,
    media: c.calc.media,
    media_lp: c.calc.porComponente.LP?.media ?? null,
    media_mat: c.calc.porComponente.MAT?.media ?? null,
    notas_lancadas: c.calc.quantidade,
    notas_esperadas: c.calc.totalEsperado,
    casas,
  };
}

/**
 * @param {object} entrada
 * @param {Array} entrada.cursos       [{id, nome, ordem}]
 * @param {Array} entrada.modalidades  [{codigo, nome, tipo, rede, remanejar_sobra_para, concorrer_ampla_em, ordem_preenchimento}]
 * @param {Array} entrada.vagas        [{curso_id, modalidade_codigo, quantidade}]
 * @param {Array} entrada.candidatos   [{id, numero_inscricao, nome, data_nascimento, curso_id, modalidade_codigo, rede_origem, situacao_inscricao, notas}]
 * @param {object} entrada.regras
 */
export function classificar({ cursos, modalidades, vagas, candidatos, regras: regrasEntrada }) {
  const regras = mergeRegras(regrasEntrada);
  const errosConfig = validarConfiguracao(modalidades);
  if (errosConfig.length) throw new ConfiguracaoInvalidaError(errosConfig.join("\n"));

  const modalidadesOrdenadas = [...modalidades].sort((a, b) => a.ordem_preenchimento - b.ordem_preenchimento);
  const modalidadesPorCodigo = Object.fromEntries(modalidadesOrdenadas.map((m) => [m.codigo, m]));
  const cursosOrdenados = [...cursos].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.nome.localeCompare(b.nome));

  const preparados = candidatos.map((c) => ({ ...c, calc: calcularMedias(c.notas, regras) }));

  const resultadoCursos = [];
  const porCandidato = {};
  const empates = [];

  for (const curso of cursosOrdenados) {
    const doCurso = preparados.filter((c) => c.curso_id === curso.id);
    const concorrentes = [];
    const naoConcorrem = [];

    for (const c of doCurso) {
      const motivo = motivoNaoConcorre(c);
      if (motivo) {
        naoConcorrem.push({ ...resumoCandidato(c, regras), motivo });
        porCandidato[c.id] = {
          situacao: "nao_classificado",
          curso_id: curso.id,
          media: c.calc.media,
          motivo,
          explicacao: [motivo],
        };
      } else if (!modalidadesPorCodigo[c.modalidade_codigo]) {
        const m = `Modalidade "${c.modalidade_codigo}" não existe neste processo.`;
        naoConcorrem.push({ ...resumoCandidato(c, regras), motivo: m });
        porCandidato[c.id] = { situacao: "nao_classificado", curso_id: curso.id, media: c.calc.media, motivo: m, explicacao: [m] };
      } else {
        concorrentes.push(c);
      }
    }

    const vagasBase = {};
    for (const m of modalidadesOrdenadas) {
      vagasBase[m.codigo] = vagas.find((v) => v.curso_id === curso.id && v.modalidade_codigo === m.codigo)?.quantidade ?? 0;
    }

    const recebidas = Object.fromEntries(modalidadesOrdenadas.map((m) => [m.codigo, []]));
    const selecionado = new Map(); // candidato_id -> codigo da modalidade de aprovação
    const pools = Object.fromEntries(modalidadesOrdenadas.map((m) => [m.codigo, []]));
    const origemNoPool = {}; // `${codigo}:${id}` -> 'propria' | 'cotista'

    // Inscritos diretamente em cada modalidade
    for (const c of concorrentes) {
      pools[c.modalidade_codigo].push(c);
      origemNoPool[`${c.modalidade_codigo}:${c.id}`] = "propria";
    }

    const listas = [];

    for (const m of modalidadesOrdenadas) {
      const capacidade = vagasBase[m.codigo] + recebidas[m.codigo].reduce((s, r) => s + r.quantidade, 0);
      const disputa = pools[m.codigo].filter((c) => !selecionado.has(c.id));
      const ordenados = [...disputa].sort((a, b) => compararCandidatos(a, b, regras).valor);

      const entradas = ordenados.map((c, i) => {
        const anterior = i > 0 ? ordenados[i - 1] : null;
        const cmp = anterior ? compararCandidatos(anterior, c, regras) : null;
        const empateNaoResolvido = cmp?.criterio === "inscricao";
        return {
          ...resumoCandidato(c, regras),
          posicao: i + 1,
          origem: origemNoPool[`${m.codigo}:${c.id}`],
          atras_de: anterior
            ? {
                candidato_id: anterior.id,
                nome: anterior.nome,
                criterio: cmp.criterio,
                detalhe: descreverCriterio(cmp.criterio, anterior, c, regras),
              }
            : null,
          empate_nao_resolvido: empateNaoResolvido,
          _c: c,
        };
      });

      for (let i = 1; i < entradas.length; i += 1) {
        if (entradas[i].empate_nao_resolvido) {
          entradas[i - 1].empate_nao_resolvido = true;
          empates.push({
            curso_id: curso.id,
            curso: curso.nome,
            modalidade: m.codigo,
            candidatos: [entradas[i - 1].nome, entradas[i].nome],
            posicoes: [entradas[i - 1].posicao, entradas[i].posicao],
            afeta_corte: entradas[i - 1].posicao <= capacidade && entradas[i].posicao > capacidade,
          });
        }
      }

      const aprovados = entradas.slice(0, capacidade);
      const naoSelecionados = entradas.slice(capacidade);
      for (const e of aprovados) selecionado.set(e.candidato_id, m.codigo);

      const sobra = Math.max(0, capacidade - aprovados.length);
      if (sobra > 0 && m.remanejar_sobra_para) {
        recebidas[m.remanejar_sobra_para].push({ de: m.codigo, de_nome: m.nome, quantidade: sobra });
      }

      // Cotistas não selecionados passam a disputar a ampla de destino.
      if (m.tipo === "cota") {
        for (const e of naoSelecionados) {
          const destino = destinoAmpla(e._c, m, modalidadesPorCodigo);
          if (destino && pools[destino] && !pools[destino].some((x) => x.id === e.candidato_id)) {
            pools[destino].push(e._c);
            origemNoPool[`${destino}:${e.candidato_id}`] = "cotista";
            e.segue_para = destino;
          }
        }
      }

      listas.push({
        codigo: m.codigo,
        nome: m.nome,
        tipo: m.tipo,
        rede: m.rede,
        vagas_base: vagasBase[m.codigo],
        vagas_recebidas: recebidas[m.codigo],
        vagas_total: capacidade,
        preenchidas: aprovados.length,
        sobra,
        sobra_remanejada_para: sobra > 0 ? m.remanejar_sobra_para || null : null,
        aprovados,
        _naoSelecionados: naoSelecionados,
      });
    }

    // Lista de espera: não selecionados em lugar nenhum, por modalidade disputada.
    for (const lista of listas) {
      lista.espera = lista._naoSelecionados
        .filter((e) => !selecionado.has(e.candidato_id))
        .map((e, i) => ({ ...e, posicao_espera: i + 1 }));
      delete lista._naoSelecionados;
    }

    // Situação e explicação por candidato
    for (const c of concorrentes) {
      const explicacao = [];
      const calc = c.calc;
      explicacao.push(
        `Média geral ${calc.media.toFixed(regras.casas_decimais_exibicao)} = soma ${(calc.soma / 1000).toFixed(2)} ÷ ${calc.quantidade} notas lançadas` +
          (calc.quantidade < calc.totalEsperado ? ` (${calc.totalEsperado - calc.quantidade} notas ausentes, item 7.3).` : "."),
      );
      const posicoes = {};
      for (const lista of listas) {
        const ap = lista.aprovados.find((e) => e.candidato_id === c.id);
        const es = lista.espera.find((e) => e.candidato_id === c.id);
        const naLista = ap || lista.espera.find((e) => e.candidato_id === c.id);
        if (!ap && !es) {
          // Pode ter disputado e sido selecionado em outra modalidade antes
          continue;
        }
        posicoes[lista.codigo] = ap ? { posicao: ap.posicao, aprovado: true } : { posicao: es.posicao, espera: es.posicao_espera };
        const linha = [`${lista.nome}: ${naLista.posicao}º de ${lista.aprovados.length + lista.espera.length} (vagas: ${lista.vagas_total})`];
        if (naLista.origem === "cotista") linha.push("— entrou nesta disputa por não ter sido selecionado na cota");
        if (naLista.atras_de) linha.push(`— atrás de ${naLista.atras_de.nome} por ${CRITERIOS[naLista.atras_de.criterio]} (${naLista.atras_de.detalhe})`);
        if (ap) linha.push("→ CLASSIFICADO");
        else linha.push(`→ classificável, ${es.posicao_espera}º na lista de espera`);
        if (naLista.empate_nao_resolvido) linha.push("⚠ empate não resolvido pelos critérios do edital");
        explicacao.push(linha.join(" "));
      }
      const modalidadeAprovacao = selecionado.get(c.id) || null;
      porCandidato[c.id] = {
        situacao: modalidadeAprovacao ? "aprovado" : "lista_espera",
        curso_id: curso.id,
        modalidade_aprovacao: modalidadeAprovacao,
        media: calc.media,
        posicoes,
        explicacao,
      };
    }

    for (const lista of listas) {
      for (const e of [...lista.aprovados, ...lista.espera]) delete e._c;
    }

    resultadoCursos.push({
      curso_id: curso.id,
      curso: curso.nome,
      vagas_total: Object.values(vagasBase).reduce((s, n) => s + n, 0),
      inscritos: doCurso.length,
      concorrentes: concorrentes.length,
      aprovados: selecionado.size,
      modalidades: listas,
      nao_concorrem: naoConcorrem,
    });
  }

  const resumo = {
    cursos: resultadoCursos.length,
    candidatos: candidatos.length,
    concorrentes: resultadoCursos.reduce((s, c) => s + c.concorrentes, 0),
    aprovados: resultadoCursos.reduce((s, c) => s + c.aprovados, 0),
    vagas: resultadoCursos.reduce((s, c) => s + c.vagas_total, 0),
    empates_nao_resolvidos: empates.length,
    empates_no_corte: empates.filter((e) => e.afeta_corte).length,
  };

  return {
    motor_versao: MOTOR_VERSAO,
    gerado_em: new Date().toISOString(),
    regras,
    resumo,
    empates,
    cursos: resultadoCursos,
    candidatos: porCandidato,
  };
}

/**
 * Exportações do módulo de Seleção (Excel e PDF).
 * Os construtores são puros (retornam workbook/doc) para poderem ser testados;
 * as funções `baixar*` apenas disparam o download no navegador.
 */
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { construirPdfResultadoOficial } from "./pdfResultado.js";
import { cabecalho, cabecalhoContinuacao, cartoes, dataHoraAgora, estiloTabela, rodape, seloNaCelula, tituloSecao } from "../pdf/tema.js";
import { COMPONENTES, ANOS, calcularMedias, formatarData, formatarMedia, mergeRegras, SITUACOES_INSCRICAO, SITUACOES_DOCUMENTACAO, SITUACOES_CLASSIFICACAO } from "./regras.js";

const VERDE = "FF15803D";
const VERDE_CLARO = "FFDCFCE7";
const CINZA = "FFF1F5F9";

const borda = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };

function nomeAba(texto, usados) {
  let base = String(texto).replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31) || "Aba";
  let nome = base;
  let i = 2;
  while (usados.has(nome.toLowerCase())) {
    const sufixo = ` (${i++})`;
    nome = base.slice(0, 31 - sufixo.length) + sufixo;
  }
  usados.add(nome.toLowerCase());
  return nome;
}

function estiloCabecalho(row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = borda;
  });
}

const rotuloRede = (r) => (r === "privada" ? "Privada" : r === "publica" ? "Pública" : "—");

/**
 * Planilha de candidatos no mesmo formato da planilha usada pela equipe:
 * aba geral + uma aba por curso × modalidade com notas 6º–9º por componente,
 * PONTOS e MÉDIA FINAL.
 */
export function construirPlanilhaCandidatos({ processo, estrutura, candidatos, documentacao = {} }) {
  const regras = mergeRegras(processo?.regras);
  const wb = new ExcelJS.Workbook();
  wb.creator = "LogZélia";
  wb.created = new Date();
  const usados = new Set();
  const cursoNome = Object.fromEntries(estrutura.cursos.map((c) => [c.id, c.nome]));
  const modNome = Object.fromEntries(estrutura.modalidades.map((m) => [m.codigo, m.nome]));

  // Aba geral
  const geral = wb.addWorksheet(nomeAba("Candidatos", usados), { views: [{ state: "frozen", ySplit: 1 }] });
  geral.columns = [
    { header: "INSC", key: "insc", width: 7 },
    { header: "NOME", key: "nome", width: 38 },
    { header: "NOME SOCIAL", key: "nome_social", width: 20 },
    { header: "DATA NASC.", key: "nasc", width: 12 },
    { header: "CURSO", key: "curso", width: 22 },
    { header: "MODALIDADE", key: "modalidade", width: 32 },
    { header: "REDE", key: "rede", width: 10 },
    { header: "ESCOLA DE ORIGEM", key: "escola", width: 30 },
    { header: "BAIRRO", key: "bairro", width: 16 },
    { header: "RESPONSÁVEL", key: "resp", width: 26 },
    { header: "TELEFONE", key: "tel", width: 16 },
    { header: "DOC. RECEBIDA EM", key: "receb", width: 14 },
    { header: "DOCUMENTAÇÃO", key: "doc", width: 20 },
    { header: "INSCRIÇÃO", key: "insc_sit", width: 14 },
    { header: "NOTAS", key: "qtd", width: 8 },
    { header: "MÉDIA", key: "media", width: 10 },
  ];
  estiloCabecalho(geral.getRow(1));
  for (const c of candidatos) {
    const calc = calcularMedias(c.notas, regras);
    geral.addRow({
      insc: c.numero_inscricao,
      nome: c.nome,
      nome_social: c.nome_social || "",
      nasc: formatarData(c.data_nascimento),
      curso: cursoNome[c.curso_id] || "",
      modalidade: modNome[c.modalidade_codigo] || c.modalidade_codigo,
      rede: rotuloRede(c.rede_origem),
      escola: c.escola_origem || "",
      bairro: c.bairro || "",
      resp: c.responsavel_nome || "",
      tel: c.responsavel_telefone || c.telefone || "",
      receb: formatarData(c.data_recebimento_documentacao),
      doc: SITUACOES_DOCUMENTACAO[documentacao[c.id]?.situacao]?.label || "",
      insc_sit: SITUACOES_INSCRICAO[c.situacao_inscricao]?.label || c.situacao_inscricao,
      qtd: `${calc.quantidade}/${calc.totalEsperado}`,
      media: calc.media === null ? null : Number(calc.media.toFixed(regras.casas_decimais_exibicao)),
    });
  }
  geral.autoFilter = { from: "A1", to: "P1" };

  // Abas por curso × modalidade (layout da planilha original)
  const componentes = COMPONENTES.filter((c) => regras.componentes.includes(c.codigo));
  const anos = regras.anos || ANOS;
  for (const curso of estrutura.cursos) {
    for (const m of estrutura.modalidades) {
      const lista = candidatos.filter((c) => c.curso_id === curso.id && c.modalidade_codigo === m.codigo);
      if (!lista.length) continue;
      const ws = wb.addWorksheet(nomeAba(`${curso.nome} ${m.codigo}`, usados), { views: [{ state: "frozen", xSplit: 2, ySplit: 3 }] });
      const totalCols = 4 + componentes.length * anos.length + 2;
      ws.mergeCells(1, 1, 1, totalCols);
      ws.getCell(1, 1).value = `CURSO TÉCNICO EM ${curso.nome.toUpperCase()} — ${m.nome.toUpperCase()}`;
      ws.getCell(1, 1).font = { bold: true, size: 13, color: { argb: VERDE } };
      ws.getRow(1).height = 22;

      const h2 = ["INSC", "NOME", "DATA NASCIMENTO", "ESCOLA DE ORIGEM"];
      ws.getRow(2).values = h2;
      ws.getRow(3).values = ["", "", "", ""];
      let col = 5;
      for (const comp of componentes) {
        ws.mergeCells(2, col, 2, col + anos.length - 1);
        ws.getCell(2, col).value = comp.nome.toUpperCase();
        anos.forEach((ano, i) => { ws.getCell(3, col + i).value = `${ano}º`; });
        col += anos.length;
      }
      ws.getCell(2, col).value = "PONTOS";
      ws.getCell(2, col + 1).value = "MÉD FINAL";
      for (let c = 1; c <= 4; c += 1) ws.mergeCells(2, c, 3, c);
      ws.mergeCells(2, col, 3, col);
      ws.mergeCells(2, col + 1, 3, col + 1);
      estiloCabecalho(ws.getRow(2));
      estiloCabecalho(ws.getRow(3));

      lista.forEach((c, idx) => {
        const r = 4 + idx;
        const calc = calcularMedias(c.notas, regras);
        const valores = [c.numero_inscricao, c.nome, formatarData(c.data_nascimento), c.escola_origem || ""];
        for (const comp of componentes) {
          for (const ano of anos) {
            const v = c.notas?.[comp.codigo]?.[String(ano)];
            valores.push(v === null || v === undefined || v === "" ? "-" : Number(v));
          }
        }
        valores.push(calc.soma / 1000, calc.media === null ? null : Number(calc.media.toFixed(regras.casas_decimais_exibicao)));
        ws.getRow(r).values = valores;
        ws.getRow(r).eachCell((cell) => { cell.border = borda; });
        if (idx % 2) ws.getRow(r).eachCell((cell) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CINZA } }; });
      });
      ws.getColumn(1).width = 6;
      ws.getColumn(2).width = 36;
      ws.getColumn(3).width = 12;
      ws.getColumn(4).width = 26;
      for (let c = 5; c < col; c += 1) ws.getColumn(c).width = 5;
      ws.getColumn(col).width = 9;
      ws.getColumn(col + 1).width = 10;
    }
  }
  return wb;
}

/** Resultado da classificação: por curso, Classificados e Classificáveis de cada modalidade. */
export function construirPlanilhaResultado({ processo, snapshot }) {
  const regras = mergeRegras(snapshot?.regras || processo?.regras);
  const casas = regras.casas_decimais_exibicao;
  const wb = new ExcelJS.Workbook();
  wb.creator = "LogZélia";
  const usados = new Set();
  const resultado = snapshot.resultado;

  const resumo = wb.addWorksheet(nomeAba("Resumo", usados));
  resumo.addRow([processo?.nome || "Processo seletivo"]).font = { bold: true, size: 14, color: { argb: VERDE } };
  resumo.addRow([`Classificação v${snapshot.versao ?? "—"} · ${etapaLabel(snapshot)} · gerada em ${new Date(snapshot.gerada_em || resultado.gerado_em || Date.now()).toLocaleString("pt-BR")}`]);
  resumo.addRow([]);
  const hr = resumo.addRow(["Curso", "Modalidade", "Vagas edital", "Recebidas", "Vagas totais", "Classificados", "Classificáveis", "Sobra remanejada para"]);
  estiloCabecalho(hr);
  for (const curso of resultado.cursos) {
    for (const m of curso.modalidades) {
      resumo.addRow([
        curso.curso, m.nome, m.vagas_base,
        m.vagas_recebidas.map((v) => `+${v.quantidade} de ${v.de}`).join(", ") || "—",
        m.vagas_total, m.preenchidas, m.espera.length, m.sobra_remanejada_para || "—",
      ]).eachCell((c) => { c.border = borda; });
    }
  }
  resumo.columns.forEach((c, i) => { c.width = [24, 36, 12, 22, 12, 13, 13, 20][i]; });
  if (resultado.empates?.length) {
    resumo.addRow([]);
    resumo.addRow(["Empates não resolvidos pelos critérios do edital (decisão da comissão)"]).font = { bold: true, color: { argb: "FFB91C1C" } };
    for (const e of resultado.empates) resumo.addRow([e.curso, e.modalidade, `${e.candidatos.join(" × ")} (posições ${e.posicoes.join(" e ")})${e.afeta_corte ? " — AFETA O CORTE" : ""}`]);
  }

  for (const curso of resultado.cursos) {
    const ws = wb.addWorksheet(nomeAba(curso.curso, usados));
    ws.columns = [{ width: 6 }, { width: 8 }, { width: 40 }, { width: 12 }, { width: 11 }, { width: 22 }, { width: 50 }];
    ws.addRow([`CURSO TÉCNICO EM ${curso.curso.toUpperCase()}`]).font = { bold: true, size: 13, color: { argb: VERDE } };
    for (const m of curso.modalidades) {
      ws.addRow([]);
      const t = ws.addRow([`${m.nome} — ${m.preenchidas}/${m.vagas_total} vagas`]);
      t.font = { bold: true };
      t.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE_CLARO } };
      estiloCabecalho(ws.addRow(["Pos.", "Insc.", "Classificados", "Nasc.", "Média", "Origem", "Critério em relação ao anterior"]));
      for (const e of m.aprovados) {
        ws.addRow([e.posicao, e.numero_inscricao, e.nome, formatarData(e.data_nascimento), formatarMedia(e.media, casas), e.origem === "cotista" ? "Cotista (não selecionado na cota)" : "Inscrito na modalidade", e.atras_de?.detalhe || ""]).eachCell((c) => { c.border = borda; });
      }
      if (m.espera.length) {
        estiloCabecalho(ws.addRow(["Esp.", "Insc.", "Classificáveis (lista de espera)", "Nasc.", "Média", "Origem", "Critério em relação ao anterior"]));
        for (const e of m.espera) {
          ws.addRow([e.posicao_espera, e.numero_inscricao, e.nome, formatarData(e.data_nascimento), formatarMedia(e.media, casas), e.origem === "cotista" ? "Cotista (não selecionado na cota)" : "Inscrito na modalidade", e.atras_de?.detalhe || ""]).eachCell((c) => { c.border = borda; });
        }
      }
    }
    if (curso.nao_concorrem.length) {
      ws.addRow([]);
      ws.addRow(["Inscrições que não concorreram"]).font = { bold: true };
      for (const e of curso.nao_concorrem) ws.addRow(["", e.numero_inscricao, e.nome, "", "", "", e.motivo]);
    }
  }
  return wb;
}

function etapaLabel(snapshot) {
  if (snapshot?.publicada) return snapshot.etapa === "final" ? "Resultado FINAL publicado" : "Resultado PRELIMINAR publicado";
  return "Prévia (não publicada)";
}

/** PDF do resultado no modelo oficial da escola (ver pdfResultado.js). */
export function construirPdfResultado({ processo, snapshot, escolaNome, logo, logoDireita, cursoId, assinatura, faixaRodape }) {
  return construirPdfResultadoOficial({ processo, snapshot, escolaNome, logo, logoDireita, cursoId, assinatura, faixaRodape });
}

const TOM_PDF = { green: "verde", amber: "ambar", red: "vermelho", blue: "azul", sky: "azul", violet: "violeta", slate: "cinza" };
const modalidadeCurta = (nome = "") => String(nome)
  .replace("Ampla Concorrência", "Ampla")
  .replace("Residência na Região", "Bairro")
  .replace("Pessoa com Deficiência", "PCD")
  .replace(" — Rede ", " · ");

/** Relatório de inscrições: situação de documentação e inscrição por candidato. */
export function construirPdfInscricoes({ processo, estrutura, candidatos, documentacao = {}, classificacao = null, escolaNome, logo, faixaRodape, filtroDescricao }) {
  const regras = mergeRegras(processo?.regras);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const titulo = "Relatório de inscrições";
  const subtitulo = [processo?.nome || "Processo seletivo", escolaNome].filter(Boolean).join(" · ");
  let y = cabecalho(doc, {
    rotulo: "LogZélia · Seleção de estudantes",
    titulo,
    subtitulo,
    logo,
    metas: [
      { rotulo: "Emitido em", valor: dataHoraAgora() },
      { rotulo: "Recorte", valor: filtroDescricao || `${candidatos.length} inscrições` },
    ],
  });

  const situacaoDoc = (c) => documentacao[c.id]?.situacao;
  const situacaoCls = (c) => classificacao?.[c.id]?.situacao || "sem_classificacao";
  y = cartoes(doc, y, [
    { rotulo: "Inscrições", valor: candidatos.length },
    { rotulo: "Deferidas", valor: candidatos.filter((c) => c.situacao_inscricao === "deferida").length, tom: "verde" },
    { rotulo: "Em análise", valor: candidatos.filter((c) => c.situacao_inscricao === "em_analise").length, tom: "ambar" },
    { rotulo: "Documentação pendente", valor: candidatos.filter((c) => situacaoDoc(c) && situacaoDoc(c) !== "completa").length, tom: "vermelho" },
    { rotulo: "Classificados (prévia)", valor: candidatos.filter((c) => situacaoCls(c) === "aprovado").length, tom: "azul" },
  ]);
  y = tituloSecao(doc, "Inscrições", y + 1, { detalhe: `${candidatos.length} registro(s)` });

  const cursoNome = Object.fromEntries(estrutura.cursos.map((c) => [c.id, c.nome]));
  const modNome = Object.fromEntries(estrutura.modalidades.map((m) => [m.codigo, m.nome]));
  const SELOS = { 6: SITUACOES_DOCUMENTACAO, 7: SITUACOES_INSCRICAO, 9: SITUACOES_CLASSIFICACAO };
  const chaves = (c) => ({ 6: situacaoDoc(c), 7: c.situacao_inscricao, 9: situacaoCls(c) });
  const base = estiloTabela({ tamanho: 7.6, paginaSeguinte: () => cabecalhoContinuacao(doc, { titulo, subtitulo }) });
  autoTable(doc, {
    ...base,
    startY: y + 1,
    head: [["Nº", "Nome", "Nasc.", "Curso", "Modalidade", "Doc. recebida", "Documentação", "Inscrição", "Média", "Classificação"]],
    body: candidatos.map((c) => {
      const calc = calcularMedias(c.notas, regras);
      const k = chaves(c);
      return [
        String(c.numero_inscricao).padStart(3, "0"), c.nome, formatarData(c.data_nascimento), cursoNome[c.curso_id] || "",
        modalidadeCurta(modNome[c.modalidade_codigo] || c.modalidade_codigo), formatarData(c.data_recebimento_documentacao),
        k[6] || "", k[7] || "", formatarMedia(calc.media, regras.casas_decimais_exibicao), k[9],
      ];
    }),
    columnStyles: {
      0: { cellWidth: 11, halign: "center", textColor: [71, 85, 105] },
      1: { fontStyle: "bold" },
      2: { cellWidth: 19, halign: "center", textColor: [71, 85, 105] },
      3: { cellWidth: 30 },
      4: { cellWidth: 30, textColor: [71, 85, 105] },
      5: { cellWidth: 20, halign: "center", textColor: [71, 85, 105] },
      6: { cellWidth: 30, halign: "center" },
      7: { cellWidth: 22, halign: "center" },
      8: { cellWidth: 16, halign: "right", fontStyle: "bold" },
      9: { cellWidth: 33, halign: "center" },
    },
    didParseCell: (d) => { if (d.section === "body" && SELOS[d.column.index]) d.cell.text = [""]; },
    didDrawCell: (d) => {
      const mapa = SELOS[d.column.index];
      if (d.section !== "body" || !mapa) return;
      const info = mapa[d.cell.raw];
      if (info) seloNaCelula(doc, d.cell, info.label, TOM_PDF[info.tone] || "cinza");
      else if (d.cell.raw) seloNaCelula(doc, d.cell, String(d.cell.raw), "cinza");
    },
  });
  rodape(doc, { texto: `LogZélia · ${subtitulo}`, faixa: faixaRodape });
  return doc;
}

// ---------------- Download (navegador) ----------------

export async function baixarWorkbook(wb, nomeArquivo) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugArquivo(texto) {
  return String(texto || "selecao")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

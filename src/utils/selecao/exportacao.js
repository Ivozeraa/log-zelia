/**
 * Exportações do módulo de Seleção (Excel e PDF).
 * Os construtores são puros (retornam workbook/doc) para poderem ser testados;
 * as funções `baixar*` apenas disparam o download no navegador.
 */
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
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

function cabecalhoPdf(doc, { titulo, subtitulo, escola, logo }) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(21, 128, 61);
  doc.rect(0, 0, w, 22, "F");
  if (logo) {
    try { doc.addImage(logo, "PNG", 10, 3, 16, 16); } catch { /* logo opcional */ }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(titulo, logo ? 30 : 10, 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text([escola, subtitulo].filter(Boolean).join(" · "), logo ? 30 : 10, 16);
  doc.setTextColor(15, 23, 42);
}

function rodapePdf(doc, texto) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(texto, 10, h - 6);
    doc.text(`Página ${i} de ${total}`, w - 10, h - 6, { align: "right" });
  }
}

/** PDF do resultado: uma seção por curso e modalidade (classificados + classificáveis). */
export function construirPdfResultado({ processo, snapshot, escolaNome, logo }) {
  const regras = mergeRegras(snapshot?.regras || processo?.regras);
  const casas = regras.casas_decimais_exibicao;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const etapa = etapaLabel(snapshot);
  cabecalhoPdf(doc, { titulo: `${processo?.nome || "Processo seletivo"} — Resultado`, subtitulo: etapa, escola: escolaNome, logo });
  let y = 30;
  if (!snapshot.publicada) {
    doc.setTextColor(185, 28, 28);
    doc.setFontSize(10);
    doc.text("DOCUMENTO DE CONFERÊNCIA — RESULTADO AINDA NÃO PUBLICADO", 10, y);
    doc.setTextColor(15, 23, 42);
    y += 6;
  }
  for (const curso of snapshot.resultado.cursos) {
    for (const m of curso.modalidades) {
      if (!m.aprovados.length && !m.espera.length) continue;
      if (y > 250) { doc.addPage(); y = 15; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(`${curso.curso} · ${m.nome}`, 10, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      const recebidas = m.vagas_recebidas.map((v) => `+${v.quantidade} de ${v.de}`).join(", ");
      doc.text(`Vagas: ${m.vagas_total}${recebidas ? ` (${m.vagas_base} do edital ${recebidas})` : ""} · Classificados: ${m.preenchidas}`, 10, y + 4.5);
      const corpo = [
        ...m.aprovados.map((e) => [e.posicao, e.numero_inscricao, e.nome, formatarMedia(e.media, casas), "Classificado"]),
        ...m.espera.map((e) => [e.posicao, e.numero_inscricao, e.nome, formatarMedia(e.media, casas), `Classificável (${e.posicao_espera}º)`]),
      ];
      autoTable(doc, {
        startY: y + 7,
        head: [["Pos.", "Insc.", "Nome", "Média", "Situação"]],
        body: corpo,
        theme: "grid",
        styles: { fontSize: 8, cellPadding: 1.4 },
        headStyles: { fillColor: [21, 128, 61] },
        columnStyles: { 0: { cellWidth: 11, halign: "center" }, 1: { cellWidth: 13, halign: "center" }, 3: { cellWidth: 20, halign: "right" }, 4: { cellWidth: 34 } },
        didParseCell: (data) => {
          if (data.section === "body" && String(data.row.raw[4]).startsWith("Classificado")) data.cell.styles.fillColor = [220, 252, 231];
        },
        margin: { left: 10, right: 10 },
      });
      y = doc.lastAutoTable.finalY + 8;
    }
  }
  rodapePdf(doc, `LogZélia · ${processo?.nome || ""} · classificação v${snapshot.versao ?? "—"} · motor ${snapshot.motor_versao || ""}`);
  return doc;
}

/** Relatório de inscrições: situação de documentação e inscrição por candidato. */
export function construirPdfInscricoes({ processo, estrutura, candidatos, documentacao = {}, classificacao = null, escolaNome, logo, filtroDescricao }) {
  const regras = mergeRegras(processo?.regras);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  cabecalhoPdf(doc, { titulo: `${processo?.nome || "Processo seletivo"} — Relatório de inscrições`, subtitulo: filtroDescricao || `${candidatos.length} candidato(s)`, escola: escolaNome, logo });
  const cursoNome = Object.fromEntries(estrutura.cursos.map((c) => [c.id, c.nome]));
  const modNome = Object.fromEntries(estrutura.modalidades.map((m) => [m.codigo, m.nome]));
  autoTable(doc, {
    startY: 28,
    head: [["Insc.", "Nome", "Nasc.", "Curso", "Modalidade", "Doc. recebida", "Documentação", "Inscrição", "Média", "Classificação"]],
    body: candidatos.map((c) => {
      const calc = calcularMedias(c.notas, regras);
      const cls = classificacao?.[c.id];
      return [
        c.numero_inscricao, c.nome, formatarData(c.data_nascimento), cursoNome[c.curso_id] || "",
        modNome[c.modalidade_codigo] || c.modalidade_codigo, formatarData(c.data_recebimento_documentacao),
        SITUACOES_DOCUMENTACAO[documentacao[c.id]?.situacao]?.label || "—",
        SITUACOES_INSCRICAO[c.situacao_inscricao]?.label || c.situacao_inscricao,
        formatarMedia(calc.media, regras.casas_decimais_exibicao),
        SITUACOES_CLASSIFICACAO[cls?.situacao || "sem_classificacao"]?.label,
      ];
    }),
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.3 },
    headStyles: { fillColor: [21, 128, 61] },
    columnStyles: { 0: { cellWidth: 11, halign: "center" }, 8: { halign: "right" } },
    margin: { left: 8, right: 8 },
  });
  rodapePdf(doc, `LogZélia · gerado em ${new Date().toLocaleString("pt-BR")}`);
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

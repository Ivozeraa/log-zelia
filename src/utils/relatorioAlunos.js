// Relatório de ocorrências por aluno (Gestão de Alunos): linhas, planilha
// e fichas individuais em PDF. Sem estado do React, para poder ser testado.
import { COR, MARGEM, cabecalho, cabecalhoContinuacao, carregarImagem, cartoes, dataHoraAgora, estiloTabela, rodape, seloNaCelula, tituloSecao } from "./pdf/tema";

const carregarPdf = () => Promise.all([import("jspdf"), import("jspdf-autotable")])
  .then(([{ jsPDF }, { default: autoTable }]) => ({ jsPDF, autoTable }));

/** Uma linha por ocorrência; aluno sem ocorrência vira uma linha "Sem ocorrências". */
export function montarLinhasRelatorio(students, occurrences, { nomeTurma, nomeEscola }) {
  const occurrenceMap = (occurrences || []).reduce((acc, item) => {
    acc[item.aluno_id] = acc[item.aluno_id] || [];
    acc[item.aluno_id].push(item);
    return acc;
  }, {});

  return students.flatMap((aluno) => {
    const alunoOccurrences = occurrenceMap[aluno.id] || [];
    return alunoOccurrences.length > 0
      ? alunoOccurrences.map((occ) => ({
        aluno_id: aluno.id,
        aluno_nome: aluno.nome,
        matricula: aluno.matricula,
        turma: nomeTurma(aluno.turma_id),
        escola: nomeEscola(aluno.escola_id),
        status: aluno.status || "normal",
        data_ocorrido: occ.data_ocorrido || "—",
        categoria: occ.categoria || "—",
        tipo: occ.tipo || "—",
        descricao: occ.descricao || "—",
        professor_nome: occ.professor_nome || "Não informado",
        ocorrencia_origem_id: occ.ocorrencia_origem_id || null,
      }))
      : [{
        aluno_id: aluno.id,
        aluno_nome: aluno.nome,
        matricula: aluno.matricula,
        turma: nomeTurma(aluno.turma_id),
        escola: nomeEscola(aluno.escola_id),
        status: aluno.status || "normal",
        data_ocorrido: "—",
        categoria: "—",
        tipo: "—",
        descricao: "Sem ocorrências",
        professor_nome: "—",
      }];
  });
}

/** Planilha separada por tabulação. */
export function montarCsvRelatorio(rows) {
  const header = [
    "aluno_nome",
    "matricula",
    "turma",
    "escola",
    "status",
    "data_ocorrido",
    "categoria",
    "tipo",
    "descricao",
    "professor_nome",
  ];

  const csv = [header.join("\t")]
    .concat(
      rows.map((row) => [
        row.aluno_nome,
        row.matricula,
        row.turma,
        row.escola,
        row.status,
        row.data_ocorrido,
        row.categoria,
        row.tipo,
        row.descricao,
        row.professor_nome || "Não informado",
      ].join("\t")),
    )
    .join("\n");

  return csv;
}

const formatarDataFicha = (valor) => {
  if (!valor || valor === "—") return "—";
  const [ano, mes, dia] = String(valor).split("T")[0].split("-");
  return dia && mes && ano ? `${dia}/${mes}/${ano}` : String(valor);
};

const TOM_SITUACAO = { suspenso: "vermelho", expulso: "vermelho", transferido: "cinza", inativo: "cinza" };
const rotuloSituacao = (s) => {
  const t = String(s || "normal").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/**
 * Fichas individuais em PDF (uma por aluno). Devolve o documento.
 * logo/faixa: data URL ou URL do Vite (carregadas aqui se necessário).
 */
export async function gerarPdfFichas(rows, { logo, faixa, bibliotecas } = {}) {
  const { jsPDF, autoTable } = bibliotecas || await carregarPdf();
  const paraDataUrl = async (img) => (!img || String(img).startsWith("data:") ? img || null : carregarImagem(img));
  const faixaUrl = faixa === undefined && !bibliotecas ? (await import("../assets/images/topo_mini.png")).default : faixa;
  const [logoPdf, faixaPdf] = await Promise.all([paraDataUrl(logo), paraDataUrl(faixaUrl)]);

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const largura = doc.internal.pageSize.getWidth();
  const emitido = dataHoraAgora();
  const alunos = new Map();
  for (const row of rows) {
    if (!alunos.has(row.aluno_id)) alunos.set(row.aluno_id, { ...row, ocorrencias: [] });
    if (row.data_ocorrido !== "—" || row.descricao !== "Sem ocorrências") alunos.get(row.aluno_id).ocorrencias.push(row);
  }
  const lista = Array.from(alunos.values());

  lista.forEach((aluno, indice) => {
    if (indice > 0) doc.addPage();
    const escola = aluno.escola || "Instituição de ensino";
    let y = cabecalho(doc, {
      rotulo: "LogZélia · Ficha individual",
      titulo: "Ficha de ocorrências do aluno",
      subtitulo: escola,
      logo: logoPdf,
      metas: [
        { rotulo: "Emitido em", valor: emitido },
        ...(lista.length > 1 ? [{ rotulo: "Ficha", valor: `${indice + 1} de ${lista.length}` }] : []),
      ],
    });

    // Cartão do aluno
    doc.setFillColor(...COR.fundo);
    doc.setDrawColor(...COR.linha);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGEM, y, largura - 2 * MARGEM, 21, 2.5, 2.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...COR.texto);
    doc.text(String(aluno.aluno_nome || "—"), MARGEM + 5, y + 8.5, { maxWidth: largura - 2 * MARGEM - 45 });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...COR.suave);
    doc.text([`Matrícula ${aluno.matricula || "—"}`, aluno.turma || "—"].join("   ·   "), MARGEM + 5, y + 15);
    doc.setFontSize(6.5);
    doc.setTextColor(...COR.apagado);
    doc.text("SITUAÇÃO ATUAL", largura - MARGEM - 5, y + 7.5, { align: "right" });
    const situacao = rotuloSituacao(aluno.status);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    const wSelo = doc.getTextWidth(situacao) + 6;
    seloNaCelula(doc, { x: largura - MARGEM - 5 - wSelo, y: y + 10, width: wSelo, height: 6 }, situacao, TOM_SITUACAO[String(aluno.status || "").toLowerCase()] || "verde");
    y += 27;

    const historico = [...aluno.ocorrencias].sort((a, b) => (new Date(a.data_ocorrido).getTime() || 0) - (new Date(b.data_ocorrido).getTime() || 0));
    const suspensoes = historico.filter((h) => String(h.categoria || "").toLowerCase().includes("suspens")).length;
    y = cartoes(doc, y, [
      { rotulo: "Ocorrências", valor: historico.length - suspensoes, tom: historico.length - suspensoes ? "azul" : undefined },
      { rotulo: "Suspensões", valor: suspensoes, tom: suspensoes ? "vermelho" : undefined },
      { rotulo: "Primeiro registro", valor: formatarDataFicha(historico[0]?.data_ocorrido) },
      { rotulo: "Último registro", valor: formatarDataFicha(historico.at(-1)?.data_ocorrido) },
    ], { altura: 15 });

    y = tituloSecao(doc, "Histórico disciplinar", y + 1, { detalhe: `${historico.length} registro(s)` });

    const linhas = historico.length
      ? historico.map((item) => {
          const suspensao = String(item.categoria || "").toLowerCase().includes("suspens");
          const tipo = item.tipo && item.tipo !== "—" ? String(item.tipo).charAt(0).toLocaleUpperCase("pt-BR") + String(item.tipo).slice(1) : "—";
          const descricao = suspensao && item.ocorrencia_origem_id
            ? `Suspensão decorrente da ocorrência registrada em ${formatarDataFicha(item.data_ocorrido)}.`
            : item.descricao || "Sem descrição registrada.";
          return [formatarDataFicha(item.data_ocorrido), suspensao ? "Suspensão" : "Ocorrência", tipo, item.professor_nome || "Não informado", descricao];
        })
      : [];

    if (!linhas.length) {
      doc.setFillColor(...COR.fundo);
      doc.roundedRect(MARGEM, y + 1, largura - 2 * MARGEM, 16, 2.5, 2.5, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...COR.suave);
      doc.text("Nenhuma ocorrência registrada para este aluno no período consultado.", largura / 2, y + 10.5, { align: "center" });
      return;
    }

    const base = estiloTabela({ tamanho: 8.2, paginaSeguinte: () => cabecalhoContinuacao(doc, { titulo: aluno.aluno_nome, subtitulo: "Ficha de ocorrências (continuação)" }) });
    autoTable(doc, {
      ...base,
      startY: y + 1,
      head: [["Data", "Registro", "Tipo", "Professor(a)", "Descrição"]],
      body: linhas,
      columnStyles: {
        0: { cellWidth: 21, fontStyle: "bold" },
        1: { cellWidth: 24, halign: "center" },
        2: { cellWidth: 24, textColor: COR.suave },
        3: { cellWidth: 32, textColor: COR.suave },
        4: { cellWidth: "auto" },
      },
      didParseCell: (d) => { if (d.section === "body" && d.column.index === 1) d.cell.text = [""]; },
      didDrawCell: (d) => {
        if (d.section === "body" && d.column.index === 1) seloNaCelula(doc, d.cell, String(d.cell.raw), d.cell.raw === "Suspensão" ? "vermelho" : "azul");
      },
    });
  });

  rodape(doc, { texto: "LogZélia · documento gerado a partir dos registros do sistema", faixa: faixaPdf });
  return doc;
}

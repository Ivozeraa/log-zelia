// Relatório de ocorrências por aluno (Gestão de Alunos): linhas, planilha
// e fichas individuais em PDF. Sem estado do React, para poder ser testado.
import { addPdfFooter } from "./pdfFooterPatch";
import { drawFittedPdfText } from "./alunosArquivos";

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

/** Fichas individuais em PDF (uma por aluno). Devolve o documento. */
export async function gerarPdfFichas(rows, { logo, bibliotecas } = {}) {
  const { jsPDF, autoTable } = bibliotecas || await carregarPdf();
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const today = new Date().toLocaleDateString("pt-BR");
  const reportTitle = "FICHA INDIVIDUAL DE OCORRÊNCIAS";
  const students = new Map();

  rows.forEach((row) => {
    if (!students.has(row.aluno_id)) {
      students.set(row.aluno_id, { ...row, ocorrencias: [] });
    }
    if (row.data_ocorrido !== "—" || row.descricao !== "Sem ocorrências") {
      students.get(row.aluno_id).ocorrencias.push(row);
    }
  });

  const studentList = Array.from(students.values());
  const drawHeader = (schoolName, continuation = false) => {
    doc.setFillColor(35, 146, 74);
    doc.rect(0, 0, pageWidth, 8, "F");
    try {
      if (logo) doc.addImage(logo, "PNG", margin, 18, 48, 48);
    } catch (error) {
      console.warn("Logo da escola não pôde ser adicionada ao relatório:", error);
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    drawFittedPdfText(doc, schoolName || "Instituição de ensino", {
      x: margin + 60, y: 32, maxWidth: 250, fontSize: 12, minFontSize: 8,
    });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("LogView • Gestão escolar", margin + 60, 48);
    doc.text(`Emitido em ${today}`, margin + 60, 62);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(22, 101, 52);
    doc.text(continuation ? "HISTÓRICO DE OCORRÊNCIAS (continuação)" : reportTitle, pageWidth - margin, 34, { align: "right" });
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.8);
    doc.line(margin, 78, pageWidth - margin, 78);
  };

  studentList.forEach((student, studentIndex) => {
    if (studentIndex > 0) doc.addPage();
    const schoolName = student.escola || "Instituição de ensino";
    drawHeader(schoolName);

    let y = 100;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("IDENTIFICAÇÃO DO ALUNO", margin, y);
    y += 12;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, top: 92, bottom: 58 },
      theme: "grid",
      head: [],
      body: [
        ["Aluno(a)", student.aluno_nome || "—", "Matrícula", student.matricula || "—"],
        ["Série/Turma", student.turma || "—", "Escola", student.escola || "—"],
        ["Situação atual", String(student.status || "normal").toUpperCase(), "Data do relatório", today],
      ],
      styles: { font: "helvetica", fontSize: 9, cellPadding: 7, lineColor: [148, 163, 184], lineWidth: 0.6, textColor: [30, 41, 59], overflow: "linebreak" },
      columnStyles: { 0: { cellWidth: 78, fontStyle: "bold", fillColor: [241, 245, 249] }, 1: { cellWidth: 175 }, 2: { cellWidth: 78, fontStyle: "bold", fillColor: [241, 245, 249] }, 3: { cellWidth: "auto" } },
    });

    y = doc.lastAutoTable.finalY + 22;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("HISTÓRICO DISCIPLINAR", margin, y);
    y += 8;

    const history = [...student.ocorrencias].sort((a, b) => {
      const dateA = new Date(a.data_ocorrido).getTime() || 0;
      const dateB = new Date(b.data_ocorrido).getTime() || 0;
      return dateA - dateB;
    });

    const formatDate = (value) => {
      if (!value || value === "—") return "data não disponível";
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("pt-BR");
    };
    const historyRows = history.length
      ? history.map((item) => {
          const category = String(item.categoria || "").toLowerCase();
          const isSuspension = category.includes("suspens");
          const recordType = isSuspension ? "Suspensão" : "Ocorrência";
          const type = item.tipo && item.tipo !== "—"
            ? String(item.tipo).charAt(0).toLocaleUpperCase("pt-BR") + String(item.tipo).slice(1)
            : "Não especificado";
          const description = isSuspension && item.ocorrencia_origem_id
            ? `Suspensão decorrente da ocorrência registrada em ${formatDate(item.data_ocorrido)}.`
            : item.descricao || "Sem descrição registrada";
          return [
            formatDate(item.data_ocorrido),
            recordType,
            type,
            item.professor_nome || "Não informado",
            description,
          ];
        })
      : [["—", "Sem registros", "—", "—", "Não há ocorrências disponíveis para este aluno no período consultado."]];

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, top: 92, bottom: 58 },
      head: [["Data", "Registro", "Tipo", "Professor responsável", "Descrição do ocorrido"]],
      body: historyRows,
      styles: { font: "helvetica", fontSize: 9.5, cellPadding: 7, lineColor: [203, 213, 225], lineWidth: 0.5, textColor: [30, 41, 59], overflow: "linebreak", valign: "middle", halign: "center" },
      headStyles: { fillColor: [35, 146, 74], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 9.5, cellPadding: 7 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 68, halign: "center", noWrap: true },
        1: { cellWidth: 68, fontStyle: "bold", halign: "center" },
        2: { cellWidth: 76, halign: "center" },
        3: { cellWidth: 100, halign: "center" },
        4: { cellWidth: "auto", halign: "justify", valign: "top", cellPadding: { top: 7, right: 8, bottom: 7, left: 8 } },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 1) {
          data.cell.styles.textColor = String(data.cell.raw).toLowerCase().includes("suspensão")
            ? [185, 28, 28]
            : [22, 101, 52];
        }
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 1) drawHeader(schoolName, true);
      },
    });

    const finalY = doc.lastAutoTable.finalY + 24;
    if (finalY < pageHeight - 80) {
      doc.setDrawColor(148, 163, 184);
      doc.line(margin, finalY, pageWidth - margin, finalY);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("Documento gerado pelo LogZélia a partir dos registros disponíveis no sistema.", margin, finalY + 14);
    }
  });

  if (!bibliotecas) await addPdfFooter(doc);
  return doc;
}

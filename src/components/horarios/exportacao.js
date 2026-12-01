// Geração do PDF e da planilha do horário. Recebe tudo por parâmetro (sem
// estado do React) para poder ser testada e carregar as bibliotecas pesadas
// só no momento da exportação.
import { WEEK_DAYS } from "../../services/horarioService";
import { addPdfFooter } from "../../utils/pdfFooterPatch";
import {
  loadPdfLibraries,
  loadExcelLibrary,
  byId,
  getCourseStyle,
  DEFAULT_COURSE_STYLE,
  SCHEDULE_EXPORT_ROWS,
  SCHEDULE_LEGEND_LEFT,
  SCHEDULE_LEGEND_RIGHT,
  PDF_FOOTER_HEIGHT,
  PDF_TOP_MARGIN,
  cellLabel,
  cellLabelPdf,
} from "./config";

const aulaNoHorario = (aulas, day, slot) => aulas.find((aula) => aula.dia === day && Number(aula.slot) === slot);

export function desenharCabecalhoPdf(doc, { schoolName, semesterLabel, logo }) {
  const pageWidth = doc.internal.pageSize.getWidth();
  if (logo) doc.addImage(logo, "PNG", 12, 4, 12, 12);

  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.setTextColor(60);
  doc.text(schoolName, 28, 11);

  doc.setFont(undefined, "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(semesterLabel, pageWidth - 12, 11, { align: "right" });
}

export function desenharRodapePdf(doc, nomeConfiguracao) {
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(203, 213, 225);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`LogZélia · ${nomeConfiguracao || "Horário"}`, 12, pageHeight - 10);
}

export function desenharTabelaTurma(doc, { turmaNome, aulas, startY, compact = false, autoTable }) {
  const course = getCourseStyle(turmaNome);
  const body = SCHEDULE_EXPORT_ROWS.map((row) => {
    if (row.type === "break") return [{ content: row.label, colSpan: 6, styles: { halign: "center", fontStyle: "bold", fillColor: [241, 245, 249], textColor: [51, 65, 85] } }];
    const cells = WEEK_DAYS.map((day) => cellLabelPdf(aulaNoHorario(aulas, day, row.slot)));
    return [{ content: `${row.slot}°`, styles: { fontStyle: "bold", halign: "center" } }, ...cells];
  });
  doc.setFontSize(compact ? 11 : 15);
  doc.setFont(undefined, "bold");
  doc.setTextColor(25);
  doc.text(turmaNome.toUpperCase(), doc.internal.pageSize.getWidth() / 2, startY, { align: "center" });
  doc.setFont(undefined, "normal");
  if (!autoTable) throw new Error("Biblioteca PDF não carregada.");

  autoTable(doc, {
    startY: startY + 5,
    head: [["", ...WEEK_DAYS.map((day) => day.replace("-feira", "").toUpperCase())]],
    body,
    theme: "grid",
    styles: { fontSize: compact ? 6.2 : 7.4, cellPadding: compact ? 1.25 : 1.8, lineColor: [203, 213, 225], lineWidth: 0.15, valign: "middle", textColor: [20, 20, 20], fontStyle: "bold" },
    headStyles: { fillColor: course.rgb, textColor: [255, 255, 255], fontStyle: "bold", halign: "center", fontSize: compact ? 6.6 : 8 },
    columnStyles: { 0: { cellWidth: compact ? 8 : 10, fillColor: [248, 250, 252] } },
    margin: { left: 10, right: 10, bottom: PDF_FOOTER_HEIGHT + 2 },
  });
  return doc.lastAutoTable.finalY;
}

export function desenharLegenda(doc, startY, course) {
  doc.setFontSize(8);
  doc.setFont(undefined, "bold");
  doc.setTextColor(course.rgb[0], course.rgb[1], course.rgb[2]);
  doc.text("HORÁRIOS", 14, startY);
  doc.setFont(undefined, "normal");
  doc.setTextColor(55);
  const lineHeight = 4.2;
  SCHEDULE_LEGEND_LEFT.forEach((line, i) => doc.text(line, 14, startY + lineHeight * (i + 1)));
  SCHEDULE_LEGEND_RIGHT.forEach((line, i) => doc.text(line, 85, startY + lineHeight * (i + 1)));
}

/**
 * Monta o PDF do horário.
 * mode: "unified" (todas as turmas em sequência) ou separado (uma por página).
 * turmaIds já vem filtrado e ordenado pela tela.
 */
export async function gerarPdfHorario({ mode = "separated", turmaIds, turmas, grid, config, schoolName, logo, bibliotecas }) {
  const { jsPDF, autoTable } = bibliotecas || (await loadPdfLibraries());
  const semesterLabel = `${config.ano_letivo} · ${config.semestre}º semestre`;
  const doc = new jsPDF("l", "mm", "a4");
  const pageHeight = doc.internal.pageSize.getHeight();
  const nomeTurma = (turmaId) => byId(turmas, turmaId)?.nome || "Turma";
  const aulasDa = (turmaId) => grid[String(turmaId)] || [];
  const cabecalho = () => desenharCabecalhoPdf(doc, { schoolName, semesterLabel, logo });

  if (mode === "unified") {
    let cursorY = PDF_TOP_MARGIN;
    cabecalho();
    turmaIds.forEach((turmaId, index) => {
      if (index > 0 && cursorY + 88 > pageHeight - PDF_FOOTER_HEIGHT) {
        doc.addPage();
        cabecalho();
        cursorY = PDF_TOP_MARGIN;
      }
      cursorY = desenharTabelaTurma(doc, { turmaNome: nomeTurma(turmaId), aulas: aulasDa(turmaId), startY: cursorY, compact: true, autoTable }) + 8;
    });
    desenharLegenda(doc, Math.min(cursorY + 3, pageHeight - 38), DEFAULT_COURSE_STYLE);
  } else {
    turmaIds.forEach((turmaId, index) => {
      if (index > 0) doc.addPage();
      cabecalho();
      const finalY = desenharTabelaTurma(doc, { turmaNome: nomeTurma(turmaId), aulas: aulasDa(turmaId), startY: PDF_TOP_MARGIN, autoTable });
      desenharLegenda(doc, finalY + 8, getCourseStyle(byId(turmas, turmaId)?.nome));
    });
  }
  for (let page = 1; page <= doc.getNumberOfPages(); page += 1) {
    doc.setPage(page);
    desenharRodapePdf(doc, config.nome);
  }
  if (!bibliotecas) await addPdfFooter(doc);
  return doc;
}

/** Monta a planilha do horário (uma aba por turma) e devolve o arquivo. */
export async function gerarExcelHorario({ turmaIds, turmas, grid, ExcelJS: excelInjetado }) {
  const ExcelJS = excelInjetado || (await loadExcelLibrary());
  const workbook = new ExcelJS.Workbook();
  const usedSheetNames = new Set();
  turmaIds.forEach((turmaId) => {
    const turmaNome = byId(turmas, turmaId)?.nome || "Turma";
    const course = getCourseStyle(turmaNome);
    const aulas = grid[String(turmaId)] || [];
    let sheetName = turmaNome.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31) || "Turma";
    let suffix = 2;
    while (usedSheetNames.has(sheetName.toLowerCase())) { sheetName = `${turmaNome.slice(0, 28)} ${suffix}`; suffix += 1; }
    usedSheetNames.add(sheetName.toLowerCase());
    const sheet = workbook.addWorksheet(sheetName, { views: [{ showGridLines: false }] });
    sheet.columns = [{ width: 9 }, ...WEEK_DAYS.map(() => ({ width: 22 }))];
    const headerFill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${course.hex}` } };
    const thinBorder = { style: "thin", color: { argb: "FFCBD5E1" } };
    const borders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
    const titleRow = sheet.addRow([turmaNome.toUpperCase()]);
    sheet.mergeCells(titleRow.number, 1, titleRow.number, 6);
    titleRow.getCell(1).font = { bold: true, size: 16 };
    titleRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    titleRow.height = 24;
    const headerRow = sheet.addRow(["", ...WEEK_DAYS.map((day) => day.replace("-feira", "").toUpperCase())]);
    headerRow.eachCell((cell) => { cell.fill = headerFill; cell.font = { bold: true, color: { argb: "FFFFFFFF" } }; cell.alignment = { horizontal: "center", vertical: "middle" }; cell.border = borders; });
    SCHEDULE_EXPORT_ROWS.forEach((row) => {
      if (row.type === "break") {
        const breakRow = sheet.addRow([row.label]);
        sheet.mergeCells(breakRow.number, 1, breakRow.number, 6);
        breakRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
        breakRow.getCell(1).font = { bold: true, color: { argb: "FF334155" } };
        breakRow.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
        breakRow.eachCell({ includeEmpty: true }, (cell) => { cell.border = borders; });
        return;
      }
      const cells = WEEK_DAYS.map((day) => cellLabel(aulaNoHorario(aulas, day, row.slot)));
      const dataRow = sheet.addRow([`${row.slot}°`, ...cells]);
      dataRow.eachCell({ includeEmpty: true }, (cell, colNumber) => { cell.border = borders; cell.alignment = { vertical: "middle", horizontal: colNumber === 1 ? "center" : "left", wrapText: true }; if (colNumber === 1) cell.font = { bold: true }; });
    });
    sheet.addRow([]);
    const legendTitle = sheet.addRow(["HORÁRIOS"]);
    legendTitle.getCell(1).font = { bold: true, color: { argb: `FF${course.hex}` } };
    const legendRows = Math.max(SCHEDULE_LEGEND_LEFT.length, SCHEDULE_LEGEND_RIGHT.length);
    for (let i = 0; i < legendRows; i += 1) {
      const legendRow = sheet.addRow(["", SCHEDULE_LEGEND_LEFT[i] || "", "", "", SCHEDULE_LEGEND_RIGHT[i] || ""]);
      sheet.mergeCells(legendRow.number, 2, legendRow.number, 3);
      sheet.mergeCells(legendRow.number, 5, legendRow.number, 6);
    }
  });
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

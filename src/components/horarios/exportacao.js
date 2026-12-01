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
  COURSE_STYLES,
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

// ---------------------------------------------------------------------------
// Quadro geral: todas as turmas e todos os dias em uma única folha A3.
// Um bloco por dia (dia na vertical à esquerda, 1º a 9º tempo nas linhas) e
// as turmas nas colunas, agrupadas por curso com a borda na cor do curso.
// ---------------------------------------------------------------------------
const QUADRO = { margem: 8, topo: 15, rodape: 7, intervalo: 2.4, colDia: 7, colTempo: 7, grupo: 4.6, serie: 4.2 };
const COR_FC = [254, 240, 138];
const COR_LINHA = [148, 163, 184];
const COR_TEXTO = [15, 23, 42];

const clarear = (rgb, fator = 0.88) => rgb.map((v) => Math.round(v + (255 - v) * fator));

/** "2º Informática A" → "2º A"; mantém o nome se não sobrar nada. */
export function rotuloTurmaQuadro(nome = "", curso = DEFAULT_COURSE_STYLE) {
  if (!curso.match) return String(nome).trim();
  const resto = String(nome).split(/\s+/).filter((parte) => parte && !curso.match.test(parte)).join(" ").trim();
  return resto || String(nome).trim();
}

/** Agrupa as turmas por curso, na ordem dos cursos e mantendo a ordem recebida dentro de cada um. */
export function agruparTurmasQuadro(turmaIds, turmas) {
  const chaves = ["adm", "eletro", "enfermagem", "informatica"];
  const ordem = [...chaves.map((chave) => COURSE_STYLES.find((curso) => curso.key === chave)).filter(Boolean), ...COURSE_STYLES.filter((curso) => !chaves.includes(curso.key)), DEFAULT_COURSE_STYLE];
  const grupos = ordem.map((curso) => ({ curso, turmas: [] }));
  turmaIds.forEach((turmaId) => {
    const nome = byId(turmas, turmaId)?.nome || "Turma";
    const curso = getCourseStyle(nome);
    grupos[ordem.indexOf(curso)].turmas.push({ id: turmaId, nome, rotulo: rotuloTurmaQuadro(nome, curso) });
  });
  return grupos.filter((grupo) => grupo.turmas.length);
}

const NOME_CURSO_QUADRO = { adm: "ADMINISTRAÇÃO", enfermagem: "ENFERMAGEM", eletro: "ELETROTÉCNICA", informatica: "INFORMÁTICA", outros: "OUTRAS TURMAS" };

function textoCentro(doc, texto, x, y, largura, altura) {
  doc.text(texto, x + largura / 2, y + altura / 2, { align: "center", baseline: "middle" });
}

/** Escolhe um tamanho de fonte único em que todas as aulas caibam na largura da coluna. */
function fonteQueCabe(doc, rotulos, largura, maximo = 6.6, minimo = 4.4) {
  let tamanho = maximo;
  doc.setFont("helvetica", "bold");
  const maior = rotulos.reduce((acc, rotulo) => Math.max(acc, doc.getStringUnitWidth(rotulo)), 0);
  if (maior > 0) tamanho = Math.min(maximo, ((largura - 2.4) * 72) / 25.4 / maior);
  return Math.max(minimo, tamanho);
}

export function desenharQuadroGeral(doc, { turmaIds, turmas, grid, titulo, logo, rodape }) {
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  const { margem, topo, intervalo, colDia, colTempo } = QUADRO;
  const grupos = agruparTurmasQuadro(turmaIds, turmas);
  const colunas = grupos.flatMap((grupo) => grupo.turmas.map((turma) => ({ ...turma, curso: grupo.curso })));
  if (!colunas.length) throw new Error("Nenhuma turma para exportar.");

  // Título
  if (logo) doc.addImage(logo, "PNG", margem, 3.2, 9, 9);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.setTextColor(...COR_TEXTO);
  doc.text(titulo, largura / 2, 9.4, { align: "center" });

  const larguraTurma = (largura - margem * 2 - colDia - colTempo) / colunas.length;
  const rotulosAulas = [];
  colunas.forEach((coluna) => (grid[String(coluna.id)] || []).forEach((aula) => rotulosAulas.push(cellLabelPdf(aula))));
  const fonteAula = fonteQueCabe(doc, rotulosAulas, larguraTurma);

  const disponivel = altura - topo - QUADRO.rodape - intervalo * (WEEK_DAYS.length - 1);
  const alturaBloco = disponivel / WEEK_DAYS.length;
  const alturaLinha = (alturaBloco - QUADRO.grupo - QUADRO.serie) / 9;
  const xTurmas = margem + colDia + colTempo;

  WEEK_DAYS.forEach((dia, indiceDia) => {
    const y0 = topo + indiceDia * (alturaBloco + intervalo);
    const yLinhas = y0 + QUADRO.grupo + QUADRO.serie;
    doc.setLineWidth(0.15);
    doc.setDrawColor(...COR_LINHA);

    // Cabeçalho do bloco: cursos e séries
    let x = xTurmas;
    grupos.forEach((grupo) => {
      const w = larguraTurma * grupo.turmas.length;
      doc.setFillColor(...clarear(grupo.curso.rgb));
      doc.setDrawColor(...grupo.curso.rgb);
      doc.setLineWidth(0.7);
      doc.rect(x + 0.45, y0 + 0.45, w - 0.9, QUADRO.grupo - 0.9, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.8);
      doc.setTextColor(...COR_TEXTO);
      textoCentro(doc, NOME_CURSO_QUADRO[grupo.curso.key] || grupo.curso.label.toUpperCase(), x, y0, w, QUADRO.grupo);
      grupo.turmas.forEach((turma, i) => {
        doc.setFontSize(6.4);
        textoCentro(doc, turma.rotulo, x + i * larguraTurma, y0 + QUADRO.grupo, larguraTurma, QUADRO.serie);
      });
      x += w;
    });

    // Coluna do dia (letras na vertical) e dos tempos
    doc.setLineWidth(0.15);
    doc.setDrawColor(...COR_LINHA);
    const letras = dia.replace("-feira", "").toUpperCase().split("");
    const alturaDia = alturaBloco - QUADRO.grupo;
    const passo = Math.min(3.1, (alturaDia - 4) / letras.length);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.4);
    doc.setTextColor(...COR_TEXTO);
    letras.forEach((letra, i) => {
      const yLetra = y0 + QUADRO.grupo + alturaDia / 2 - (passo * (letras.length - 1)) / 2 + i * passo;
      doc.text(letra, margem + colDia / 2, yLetra, { align: "center", baseline: "middle" });
    });

    for (let slot = 1; slot <= 9; slot += 1) {
      const y = yLinhas + (slot - 1) * alturaLinha;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.2);
      doc.setTextColor(...COR_TEXTO);
      textoCentro(doc, `${slot}º`, margem + colDia, y, colTempo, alturaLinha);
      colunas.forEach((coluna, i) => {
        const aula = aulaNoHorario(grid[String(coluna.id)] || [], dia, slot);
        if (!aula) return;
        const xc = xTurmas + i * larguraTurma;
        if (aula.tipo === "FC") {
          doc.setFillColor(...COR_FC);
          doc.rect(xc, y, larguraTurma, alturaLinha, "F");
        }
        doc.setFontSize(fonteAula);
        doc.setTextColor(...COR_TEXTO);
        doc.text(cellLabelPdf(aula), xc + 1.2, y + alturaLinha / 2, { baseline: "middle", maxWidth: larguraTurma - 2 });
      });
    }

    // Grade: linhas finas e contorno mais forte do bloco
    doc.setDrawColor(...COR_LINHA);
    doc.setLineWidth(0.12);
    for (let linha = 0; linha <= 9; linha += 1) {
      const y = yLinhas + linha * alturaLinha;
      doc.line(margem + colDia, y, largura - margem, y);
    }
    doc.line(xTurmas, y0 + QUADRO.grupo, largura - margem, y0 + QUADRO.grupo);
    for (let i = 0; i <= colunas.length; i += 1) {
      const xl = xTurmas + i * larguraTurma;
      doc.line(xl, y0 + QUADRO.grupo, xl, yLinhas + 9 * alturaLinha);
    }
    doc.line(margem + colDia, y0 + QUADRO.grupo, margem + colDia, yLinhas + 9 * alturaLinha);
    doc.setDrawColor(...COR_TEXTO);
    doc.setLineWidth(0.45);
    doc.rect(margem, y0 + QUADRO.grupo, largura - margem * 2, alturaBloco - QUADRO.grupo);
    doc.line(margem + colDia, y0 + QUADRO.grupo, margem + colDia, y0 + alturaBloco);
    doc.line(xTurmas, y0 + QUADRO.grupo, xTurmas, y0 + alturaBloco);
    doc.line(margem + colDia, yLinhas, largura - margem, yLinhas);
  });

  if (rodape) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(rodape, margem, altura - 3);
    doc.text("FC em destaque amarelo", largura - margem, altura - 3, { align: "right" });
  }
}

const dataCurta = (data = new Date()) => data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * Monta o PDF do horário.
 * mode: "unified" (quadro geral numa folha A3), "separated"/"course" (uma página por turma).
 * turmaIds já vem filtrado e ordenado pela tela.
 */
export async function gerarPdfHorario({ mode = "separated", turmaIds, turmas, grid, config, schoolName, logo, bibliotecas, emitidoEm = new Date() }) {
  const { jsPDF, autoTable } = bibliotecas || (await loadPdfLibraries());
  const semesterLabel = `${config.ano_letivo} · ${config.semestre}º semestre`;
  const nomeTurma = (turmaId) => byId(turmas, turmaId)?.nome || "Turma";
  const aulasDa = (turmaId) => grid[String(turmaId)] || [];

  if (mode === "unified") {
    const doc = new jsPDF("l", "mm", "a3");
    const titulo = `${String(schoolName || "Escola").toUpperCase()} – HORÁRIO ${config.ano_letivo}.${config.semestre} (${dataCurta(emitidoEm)})`;
    desenharQuadroGeral(doc, { turmaIds, turmas, grid, titulo, logo, rodape: `LogZélia · ${config.nome || "Horário"}` });
    return doc;
  }

  const doc = new jsPDF("l", "mm", "a4");
  turmaIds.forEach((turmaId, index) => {
    if (index > 0) doc.addPage();
    desenharCabecalhoPdf(doc, { schoolName, semesterLabel, logo });
    const finalY = desenharTabelaTurma(doc, { turmaNome: nomeTurma(turmaId), aulas: aulasDa(turmaId), startY: PDF_TOP_MARGIN, autoTable });
    desenharLegenda(doc, finalY + 8, getCourseStyle(byId(turmas, turmaId)?.nome));
  });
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

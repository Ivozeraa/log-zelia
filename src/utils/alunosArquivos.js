import { notify } from "./notify";

export const CSV_HEADERS = ["nome", "matricula", "turma_id", "escola_id"];

export const normalizeCsvLine = (text) => text.replace(/\r/g, "");

export const parseCsv = (csvText) => {
  const normalized = normalizeCsvLine(csvText).trim();
  const lines = normalized.split("\n").filter((line) => line.trim() !== "");

  if (lines.length === 0) {
    return { rows: [], errors: ["Arquivo CSV vazio."] };
  }

  const separator = lines[0].includes("\t") ? "\t" : ",";
  const headers = lines[0]
    .split(separator)
    .map((value) => value.trim().toLowerCase());

  const missingHeader = CSV_HEADERS.find((header) => !headers.includes(header));
  if (missingHeader) {
    return {
      rows: [],
      errors: [
        `Cabeçalho inválido. O arquivo precisa conter: ${CSV_HEADERS.join(", ")}.`,
      ],
    };
  }

  const rows = [];
  const errors = [];

  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index];
    const values = line.split(separator).map((value) => value.trim());

    if (values.every((value) => value === "")) {
      continue;
    }

    const row = headers.reduce((acc, header, headerIndex) => {
      acc[header] = values[headerIndex] ?? "";
      return acc;
    }, {});

    const missingValue = CSV_HEADERS.find(
      (header) => !row[header] || row[header].toString().trim() === "",
    );

    if (missingValue) {
      errors.push(
        `Linha ${index + 1}: falta o valor de '${missingValue}'.`,
      );
      continue;
    }

    rows.push({
      nome: row.nome,
      matricula: row.matricula,
      turma_id: row.turma_id,
      escola_id: row.escola_id,
    });
  }

  return { rows, errors };
};

export const downloadCsv = (content, filename) => {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    notify.success("Texto copiado para a área de transferência.");
  } catch (err) {
    console.error("Erro ao copiar para clipboard", err);
    notify.error("Não foi possível copiar o texto.");
  }
};

export const drawFittedPdfText = (doc, text, { x, y, maxWidth, fontSize, minFontSize = 8, align = "left" }) => {
  const value = String(text || "");
  let currentSize = fontSize;

  doc.setFontSize(currentSize);
  while (currentSize > minFontSize && doc.getTextWidth(value) > maxWidth) {
    currentSize -= 0.5;
    doc.setFontSize(currentSize);
  }

  doc.text(value, x, y, { align, maxWidth });
  return currentSize;
};

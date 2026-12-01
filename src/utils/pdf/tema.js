// Padrão visual dos relatórios em PDF do LogZélia (exceto documentos com
// modelo oficial, como o resultado da Seleção). Unidade: milímetros.

export const COR = {
  marca: [21, 128, 61],
  marcaEscura: [20, 83, 45],
  marcaClara: [220, 252, 231],
  texto: [15, 23, 42],
  suave: [71, 85, 105],
  apagado: [148, 163, 184],
  linha: [226, 232, 240],
  fundo: [248, 250, 252],
  branco: [255, 255, 255],
};

/** Tons para selos e cartões: [fundo, texto]. */
export const TOM = {
  verde: [[220, 252, 231], [22, 101, 52]],
  ambar: [[254, 243, 199], [146, 64, 14]],
  vermelho: [[254, 226, 226], [153, 27, 27]],
  azul: [[224, 242, 254], [7, 89, 133]],
  violeta: [[237, 233, 254], [91, 33, 182]],
  cinza: [[241, 245, 249], [51, 65, 85]],
};

const MARGEM = 12;

/** Carrega uma imagem (URL do Vite) como data URL; null se falhar. */
export async function carregarImagem(url) {
  if (!url) return null;
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((resolve) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(leitor.result);
      leitor.onerror = () => resolve(null);
      leitor.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const cor = (doc, metodo, rgb) => doc[metodo](rgb[0], rgb[1], rgb[2]);

function textoAjustado(doc, texto, x, y, larguraMax, tamanho, minimo, opcoes = {}) {
  let t = tamanho;
  doc.setFontSize(t);
  while (t > minimo && doc.getTextWidth(String(texto)) > larguraMax) {
    t -= 0.5;
    doc.setFontSize(t);
  }
  doc.text(String(texto), x, y, opcoes);
}

/**
 * Cabeçalho da primeira página. Devolve o y onde o conteúdo começa.
 * metas: [{ rotulo, valor }] exibidos à direita (ex.: emitido em).
 */
export function cabecalho(doc, { rotulo = "LogZélia · Gestão escolar", titulo, subtitulo, logo, metas = [] }) {
  const largura = doc.internal.pageSize.getWidth();
  cor(doc, "setFillColor", COR.marca);
  doc.rect(0, 0, largura, 2.2, "F");

  let x = MARGEM;
  if (logo) {
    try {
      doc.addImage(logo, "PNG", MARGEM, 8, 17, 17);
      x = MARGEM + 21;
    } catch { /* sem logo */ }
  }
  const larguraMetas = metas.length ? 52 : 0;
  const larguraTitulo = largura - x - MARGEM - larguraMetas - 4;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  cor(doc, "setTextColor", COR.marca);
  doc.text(String(rotulo).toUpperCase(), x, 11.5, { charSpace: 0.4 });

  cor(doc, "setTextColor", COR.texto);
  textoAjustado(doc, titulo, x, 18.5, larguraTitulo, 16, 11);

  if (subtitulo) {
    doc.setFont("helvetica", "normal");
    cor(doc, "setTextColor", COR.suave);
    textoAjustado(doc, subtitulo, x, 24, larguraTitulo, 9, 7);
  }

  metas.slice(0, 3).forEach((m, i) => {
    const y = 10 + i * 7.6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    cor(doc, "setTextColor", COR.apagado);
    doc.text(String(m.rotulo).toUpperCase(), largura - MARGEM, y, { align: "right", charSpace: 0.2 });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    cor(doc, "setTextColor", COR.texto);
    doc.text(String(m.valor), largura - MARGEM, y + 3.4, { align: "right" });
  });

  cor(doc, "setDrawColor", COR.linha);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, 30, largura - MARGEM, 30);
  return 36;
}

/** Cabeçalho compacto das páginas seguintes. Devolve o y de início do conteúdo. */
export function cabecalhoContinuacao(doc, { titulo, subtitulo }) {
  const largura = doc.internal.pageSize.getWidth();
  cor(doc, "setFillColor", COR.marca);
  doc.rect(0, 0, largura, 2.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  cor(doc, "setTextColor", COR.texto);
  doc.text(String(titulo), MARGEM, 10);
  if (subtitulo) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    cor(doc, "setTextColor", COR.apagado);
    doc.text(String(subtitulo), largura - MARGEM, 10, { align: "right" });
  }
  cor(doc, "setDrawColor", COR.linha);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, 13.5, largura - MARGEM, 13.5);
  return 19;
}

/** Título de seção com marcador verde. Devolve o y seguinte. */
export function tituloSecao(doc, texto, y, { detalhe } = {}) {
  const largura = doc.internal.pageSize.getWidth();
  cor(doc, "setFillColor", COR.marca);
  doc.roundedRect(MARGEM, y - 3.4, 1.2, 4.4, 0.6, 0.6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  cor(doc, "setTextColor", COR.texto);
  doc.text(texto, MARGEM + 3.5, y);
  if (detalhe) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    cor(doc, "setTextColor", COR.apagado);
    doc.text(String(detalhe), largura - MARGEM, y, { align: "right" });
  }
  return y + 4;
}

/**
 * Linha de cartões de números. itens: [{ rotulo, valor, tom }]. Devolve o y seguinte.
 * formal: cartões brancos com contorno cinza, sem cores por item (relatórios escolares).
 */
export function cartoes(doc, y, itens, { altura = 17, formal = false } = {}) {
  if (formal) return cartoesFormais(doc, y, itens, altura);
  const largura = doc.internal.pageSize.getWidth();
  const espaco = 3;
  const w = (largura - 2 * MARGEM - espaco * (itens.length - 1)) / itens.length;
  itens.forEach((item, i) => {
    const x = MARGEM + i * (w + espaco);
    const [fundo, texto] = TOM[item.tom] || [COR.fundo, COR.texto];
    cor(doc, "setFillColor", item.tom ? fundo : COR.fundo);
    cor(doc, "setDrawColor", item.tom ? fundo : COR.linha);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, w, altura, 2.2, 2.2, "FD");
    doc.setFont("helvetica", "bold");
    cor(doc, "setTextColor", item.tom ? texto : COR.texto);
    textoAjustado(doc, item.valor, x + 4, y + altura - 7.6, w - 8, altura >= 17 ? 15 : 13, 9);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    cor(doc, "setTextColor", item.tom ? texto : COR.suave);
    textoAjustado(doc, String(item.rotulo).toUpperCase(), x + 4, y + altura - 3.2, w - 8, 7, 5.5);
  });
  return y + altura + 6;
}

function cartoesFormais(doc, y, itens, altura) {
  const largura = doc.internal.pageSize.getWidth();
  const espaco = 3;
  const w = (largura - 2 * MARGEM - espaco * (itens.length - 1)) / itens.length;
  itens.forEach((item, i) => {
    const x = MARGEM + i * (w + espaco);
    cor(doc, "setFillColor", COR.branco);
    cor(doc, "setDrawColor", [203, 213, 225]);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, w, altura, 1, 1, "FD");
    cor(doc, "setFillColor", COR.marca);
    doc.rect(x + 0.6, y + 2.5, 0.7, altura - 5, "F");
    doc.setFont("helvetica", "bold");
    cor(doc, "setTextColor", COR.texto);
    textoAjustado(doc, item.valor, x + 4, y + altura - 7.6, w - 8, altura >= 17 ? 14 : 12, 9);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    cor(doc, "setTextColor", COR.suave);
    textoAjustado(doc, String(item.rotulo).toUpperCase(), x + 4, y + altura - 3.2, w - 8, 6.8, 5.5);
  });
  return y + altura + 6;
}

/** Desenha um selo (pílula) centralizado na célula da autoTable. */
export function seloNaCelula(doc, celula, texto, tom = "cinza") {
  if (!texto) return;
  const [fundo, corTexto] = TOM[tom] || TOM.cinza;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  const w = Math.min(celula.width - 2, doc.getTextWidth(texto) + 5);
  const h = 4.6;
  const x = celula.x + (celula.width - w) / 2;
  const y = celula.y + (celula.height - h) / 2;
  cor(doc, "setFillColor", fundo);
  doc.roundedRect(x, y, w, h, 2.3, 2.3, "F");
  cor(doc, "setTextColor", corTexto);
  doc.text(texto, x + w / 2, y + h / 2 + 0.05, { align: "center", baseline: "middle", maxWidth: w - 1 });
}

/**
 * Estilo de tabela moderno para a autoTable: cabeçalho claro em caixa-alta,
 * linhas finas e zebra suave. Mescle com as opções de cada relatório.
 */
export function estiloTabela({ tamanho = 8, paginaSeguinte, formal = false } = {}) {
  const proximaPagina = paginaSeguinte ? (d) => { if (d.pageNumber > 1) paginaSeguinte(); } : undefined;
  if (formal) {
    // Grade completa e cabeçalho cinza, sem zebra: aparência de documento escolar.
    return {
      theme: "grid",
      margin: { left: MARGEM, right: MARGEM, top: 22, bottom: 20 },
      styles: { font: "helvetica", fontSize: tamanho, textColor: COR.texto, cellPadding: { top: 2.2, bottom: 2.2, left: 2.4, right: 2.4 }, valign: "middle", overflow: "linebreak", lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [226, 232, 240], textColor: COR.texto, fontStyle: "bold", fontSize: tamanho - 0.6, lineColor: [148, 163, 184], lineWidth: 0.25 },
      willDrawPage: proximaPagina,
    };
  }
  return {
    theme: "plain",
    margin: { left: MARGEM, right: MARGEM, top: 22, bottom: 20 },
    styles: { font: "helvetica", fontSize: tamanho, textColor: COR.texto, cellPadding: { top: 2.6, bottom: 2.6, left: 2.4, right: 2.4 }, valign: "middle", overflow: "linebreak", lineColor: COR.linha, lineWidth: { bottom: 0.2 } },
    headStyles: { fillColor: [241, 245, 249], textColor: COR.suave, fontStyle: "bold", fontSize: tamanho - 1.2, cellPadding: { top: 2.4, bottom: 2.4, left: 2.4, right: 2.4 }, lineWidth: { bottom: 0.35 }, lineColor: [203, 213, 225] },
    alternateRowStyles: { fillColor: COR.fundo },
    willDrawPage: paginaSeguinte
      ? (d) => { if (d.pageNumber > 1) paginaSeguinte(); }
      : undefined,
  };
}

/** Rodapé em todas as páginas: texto, "Página X de Y" e faixa colorida opcional. */
export function rodape(doc, { texto, faixa } = {}) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    const largura = doc.internal.pageSize.getWidth();
    const altura = doc.internal.pageSize.getHeight();
    const alturaFaixa = faixa ? largura * (330 / 8002) : 0;
    const y = altura - alturaFaixa - 5;
    cor(doc, "setDrawColor", COR.linha);
    doc.setLineWidth(0.25);
    doc.line(MARGEM, y - 4, largura - MARGEM, y - 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    cor(doc, "setTextColor", COR.apagado);
    if (texto) doc.text(texto, MARGEM, y);
    doc.setFont("helvetica", "bold");
    cor(doc, "setTextColor", COR.suave);
    doc.text(`Página ${i} de ${total}`, largura - MARGEM, y, { align: "right" });
    if (faixa) {
      try { doc.addImage(faixa, "PNG", 0, altura - alturaFaixa, largura, alturaFaixa); } catch { /* sem faixa */ }
    }
  }
}

export const dataHoraAgora = () => new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
export { MARGEM };

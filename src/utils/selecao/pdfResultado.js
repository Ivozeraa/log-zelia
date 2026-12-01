/**
 * PDF oficial do resultado do processo seletivo, no modelo usado pela escola
 * (RESULTADO-FINAL-SELECAO-ANA-ZELIA-2026.pdf):
 *  - cabeçalho com brasão, linhas institucionais e rodapé com endereço em todas as páginas;
 *  - por curso: texto de abertura, quadro-resumo (vagas, inscritos, selecionados);
 *  - por categoria: faixa na cor do curso, CANDIDATOS CLASSIFICADOS e
 *    CANDIDATOS CLASSIFICÁVEIS - LISTA DE ESPERA (numeração contínua);
 *  - colunas coloridas (candidato, média com 5 casas, data de nascimento);
 *  - local, data e assinatura ao final.
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatarData } from "./regras.js";
import { normalizarNome } from "./duplicidade.js";

import { TEMPLATE_ABERTURA, documentoPadrao, configDocumento } from "./documentoConfig.js";

export { TEMPLATE_ABERTURA, documentoPadrao, configDocumento };

// ---------------------------------------------------------------------------
// Cores e rótulos (padrão do documento da escola)
// ---------------------------------------------------------------------------

export function corDoCurso(nome) {
  const n = normalizarNome(nome);
  if (/admin|comerc/.test(n)) return [79, 129, 189];
  if (/eletro/.test(n)) return [228, 108, 10];
  if (/enferm/.test(n)) return [0, 160, 80];
  if (/inform|intelig|redes|ciber|computa/.test(n)) return [148, 54, 52];
  return [21, 128, 61];
}

const ROTULOS = {
  AMPLA_PUB: { resumo: "REDE PÚBLICA – AMPLA CONCORRÊNCIA", faixa: "REDE PÚBLICA AMPLA CONCORRÊNCIA" },
  BAIRRO_PUB: { resumo: "REDE PÚBLICA - BAIRRO", faixa: "REDE PÚBLICA DO BAIRRO" },
  AMPLA_PRIV: { resumo: "REDE PRIVADA – AMPLA CONCORRÊNCIA", faixa: "REDE PRIVADA – AMPLA CONCORRÊNCIA" },
  BAIRRO_PRIV: { resumo: "REDE PRIVADA BAIRRO", faixa: "REDE PRIVADA – BAIRRO" },
  PCD: { resumo: "PESSOA COM DEFICIÊNCIA", faixa: "PESSOA COM DEFICIÊNCIA" },
};
const ORDEM = ["AMPLA_PUB", "BAIRRO_PUB", "AMPLA_PRIV", "BAIRRO_PRIV", "PCD"];

const rotulo = (m, tipo) => ROTULOS[m.codigo]?.[tipo] || String(m.nome || m.codigo).toUpperCase();
const ordenarCategorias = (lista) =>
  [...lista].sort((a, b) => {
    const ia = ORDEM.indexOf(a.codigo);
    const ib = ORDEM.indexOf(b.codigo);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });

const dois = (n) => String(n).padStart(2, "0");
const media = (v, casas) => (v === null || v === undefined ? "—" : Number(v).toFixed(casas).replace(".", ","));
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const dataPorExtenso = (d) => {
  const data = new Date(d);
  const mes = MESES[data.getMonth()];
  return `${data.getDate()} de ${mes.charAt(0).toUpperCase()}${mes.slice(1)} de ${data.getFullYear()}`;
};

// ---------------------------------------------------------------------------
// Texto com trechos em negrito (**...**), justificado
// ---------------------------------------------------------------------------

// Cada palavra é uma lista de segmentos (o negrito pode mudar no meio, ex.: "**Escola**,").
function palavrasDoTexto(texto) {
  const palavras = [];
  let atual = [];
  let negrito = false;
  let buffer = "";
  const fecharSegmento = () => {
    if (buffer) atual.push({ texto: buffer, negrito });
    buffer = "";
  };
  const fecharPalavra = () => {
    fecharSegmento();
    if (atual.length) palavras.push(atual);
    atual = [];
  };
  const t = String(texto || "");
  for (let i = 0; i < t.length; i += 1) {
    if (t[i] === "*" && t[i + 1] === "*") {
      fecharSegmento();
      negrito = !negrito;
      i += 1;
    } else if (/\s/.test(t[i])) {
      fecharPalavra();
    } else {
      buffer += t[i];
    }
  }
  fecharPalavra();
  return palavras;
}

function paragrafo(doc, texto, x, y, largura, { tamanho = 10, entrelinha = 5.1 } = {}) {
  doc.setFontSize(tamanho);
  const medir = (seg) => {
    doc.setFont("helvetica", seg.negrito ? "bold" : "normal");
    return doc.getTextWidth(seg.texto);
  };
  doc.setFont("helvetica", "normal");
  const espaco = doc.getTextWidth(" ");
  const linhas = [];
  let atual = [];
  let w = 0;
  for (const segmentos of palavrasDoTexto(texto)) {
    const medidos = segmentos.map((seg) => ({ ...seg, w: medir(seg) }));
    const lp = medidos.reduce((s, seg) => s + seg.w, 0);
    if (atual.length && w + espaco + lp > largura) {
      linhas.push({ itens: atual, largura: w });
      atual = [];
      w = 0;
    }
    w += (atual.length ? espaco : 0) + lp;
    atual.push({ segmentos: medidos, w: lp });
  }
  if (atual.length) linhas.push({ itens: atual, largura: w, ultima: true });

  linhas.forEach((linha, i) => {
    const gaps = linha.itens.length - 1;
    const extra = !linha.ultima && gaps > 0 ? (largura - linha.largura) / gaps : 0;
    let cx = x;
    for (const palavra of linha.itens) {
      let px = cx;
      for (const seg of palavra.segmentos) {
        doc.setFont("helvetica", seg.negrito ? "bold" : "normal");
        doc.text(seg.texto, px, y + i * entrelinha);
        px += seg.w;
      }
      cx += palavra.w + espaco + extra;
    }
  });
  doc.setFont("helvetica", "normal");
  return y + linhas.length * entrelinha;
}

const preencherTexto = (tpl, vars) => String(tpl || "").replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

function listaCursos(nomes) {
  if (nomes.length <= 1) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}

// ---------------------------------------------------------------------------
// Documento
// ---------------------------------------------------------------------------

const PAGINA = { largura: 210, altura: 297, margem: 12, topo: 37, base: 30 };

// Cabeçalho: brasão, texto e logo do Governo alinhados pelo mesmo centro
// vertical (CABECALHO.centro); o texto fica centrado na página e diminui se
// precisar para não encostar nas logos. Rodapé: endereço + faixa colorida.
const CABECALHO = { centro: 17, brasao: 24, governoLargura: 30, folga: 3, linha: 32 };
const FAIXA_RODAPE = { largura: 8002, altura: 330 };

function cabecalhoRodape(doc, cfg, logo, logoDireita, faixaRodape) {
  const { largura, altura, margem } = PAGINA;
  const { centro, brasao, governoLargura, folga } = CABECALHO;
  if (logo) {
    try { doc.addImage(logo, "PNG", margem, centro - brasao / 2, brasao, brasao); } catch { /* sem logo */ }
  }
  // Logo da SEDUC/Governo do Ceará (proporção 666×220); sem imagem, usa texto.
  let logoDireitaOk = false;
  if (logoDireita) {
    try {
      const h = governoLargura * (220 / 666);
      doc.addImage(logoDireita, "PNG", largura - margem - governoLargura, centro - h / 2, governoLargura, h);
      logoDireitaOk = true;
    } catch { /* usa o texto */ }
  }
  if (!logoDireitaOk) {
    doc.setTextColor(60, 60, 60);
    doc.setFont("times", "bold");
    doc.setFontSize(9.5);
    doc.text("GOVERNO DO", largura - margem, centro - 3, { align: "right" });
    doc.text("ESTADO DO CEARÁ", largura - margem, centro + 1, { align: "right" });
    doc.setFont("times", "italic");
    doc.setFontSize(7.5);
    doc.text("Secretaria da Educação", largura - margem, centro + 4.5, { align: "right" });
  }

  // Texto centrado na página, no espaço simétrico livre entre as logos.
  const linhas = (cfg.cabecalho || []).filter(Boolean);
  if (linhas.length) {
    const ocupadoLados = Math.max(brasao, governoLargura) + folga;
    const larguraLivre = largura - 2 * (margem + ocupadoLados);
    doc.setTextColor(0, 0, 0);
    doc.setFont("times", "bold");
    let tamanho = 10.5;
    doc.setFontSize(tamanho);
    while (tamanho > 8 && Math.max(...linhas.map((l) => doc.getTextWidth(l))) > larguraLivre) {
      tamanho -= 0.25;
      doc.setFontSize(tamanho);
    }
    const entrelinha = tamanho * 0.41;
    const alturaMaiuscula = tamanho * 0.3528 * 0.66;
    const primeira = centro + (alturaMaiuscula - (linhas.length - 1) * entrelinha) / 2;
    linhas.forEach((l, k) => doc.text(l, largura / 2, primeira + k * entrelinha, { align: "center" }));
  }
  doc.setLineWidth(0.3);
  doc.setDrawColor(0, 0, 0);
  doc.line(margem, CABECALHO.linha, largura - margem, CABECALHO.linha);

  // Rodapé: linha, endereço e a faixa colorida (topo_mini) na borda da página.
  const alturaFaixa = faixaRodape ? largura * (FAIXA_RODAPE.altura / FAIXA_RODAPE.largura) : 0;
  const base = altura - alturaFaixa - 2;
  const rodape = (cfg.rodape || []).filter(Boolean);
  doc.setTextColor(0, 0, 0);
  doc.setFont("times", "bold");
  doc.line(margem, base - 13.5, largura - margem, base - 13.5);
  doc.setFontSize(9);
  rodape.forEach((l, k) => doc.text(l, largura / 2, base - 9.3 + k * 3.9, { align: "center" }));
  if (faixaRodape) {
    try { doc.addImage(faixaRodape, "PNG", 0, altura - alturaFaixa, largura, alturaFaixa); } catch { /* sem faixa */ }
  }
}

function marcaDagua(doc, texto) {
  try {
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.1 }));
    doc.setFont("helvetica", "bold");
    doc.setFontSize(44);
    doc.setTextColor(200, 0, 0);
    const angulo = 35;
    const rad = (angulo * Math.PI) / 180;
    const w = doc.getTextWidth(texto);
    const x = PAGINA.largura / 2 - (w / 2) * Math.cos(rad);
    const y = PAGINA.altura / 2 + (w / 2) * Math.sin(rad);
    doc.text(texto, x, y, { angle: angulo });
    doc.restoreGraphicsState();
  } catch { /* GState indisponível */ }
  doc.setTextColor(0, 0, 0);
}

function faixa(doc, texto, cor, y) {
  const { largura, margem } = PAGINA;
  doc.setFillColor(...cor);
  doc.rect(margem, y, largura - 2 * margem, 7.2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  let tam = 10.5;
  doc.setFontSize(tam);
  while (doc.getTextWidth(texto) > largura - 2 * margem - 4 && tam > 7) doc.setFontSize((tam -= 0.5));
  doc.text(texto, largura / 2, y + 5.1, { align: "center" });
  doc.setTextColor(0, 0, 0);
  return y + 7.2;
}

function tituloLista(doc, texto, y) {
  const { largura, margem } = PAGINA;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  const miolo = ` ${texto} `;
  const disponivel = largura - 2 * margem;
  const traco = doc.getTextWidth("_");
  const lados = Math.max(2, Math.floor((disponivel - doc.getTextWidth(miolo)) / traco / 2));
  doc.text(`${"_".repeat(lados)}${texto}${"_".repeat(lados)}`, largura / 2, y + 4, { align: "center" });
  return y + 6.5;
}

const CORES_COLUNAS = { candidato: [235, 241, 222], escola: [218, 238, 232], media: [253, 233, 217], data: [219, 229, 241] };

function tabelaCandidatos(doc, linhas, y, { cabecalho, casas, inicio = 0, comEscola = false }) {
  const cabecalhoColunas = comEscola
    ? ["", "CANDIDATO", "ESCOLA DE ORIGEM (9º ANO)", "MÉDIA", "DATA NASC."]
    : ["", "CANDIDATO", "MÉDIA", "DATA NASCIMENTO"];
  const linha = (e, i) => {
    const base = [dois(inicio + i + 1), String(e.nome || "").toUpperCase()];
    if (comEscola) base.push(String(e.escola_origem || "—").toUpperCase());
    return [...base, media(e.media, casas), formatarData(e.data_nascimento)];
  };
  const colunas = comEscola
    ? {
        0: { cellWidth: 10, halign: "left" },
        1: { fillColor: CORES_COLUNAS.candidato },
        2: { cellWidth: 62, fillColor: CORES_COLUNAS.escola, fontSize: 7 },
        3: { cellWidth: 22, halign: "center", fillColor: CORES_COLUNAS.media },
        4: { cellWidth: 22, halign: "center", fillColor: CORES_COLUNAS.data },
      }
    : {
        0: { cellWidth: 10, halign: "left" },
        1: { fillColor: CORES_COLUNAS.candidato },
        2: { cellWidth: 42, halign: "center", fillColor: CORES_COLUNAS.media },
        3: { cellWidth: 40, halign: "center", fillColor: CORES_COLUNAS.data },
      };
  autoTable(doc, {
    startY: y,
    head: cabecalho ? [cabecalhoColunas] : undefined,
    showHead: cabecalho ? "firstPage" : "never",
    body: linhas.map(linha),
    rowPageBreak: "avoid",
    theme: "grid",
    margin: { left: PAGINA.margem, right: PAGINA.margem, top: PAGINA.topo, bottom: PAGINA.base },
    styles: { font: "helvetica", fontSize: 8, fontStyle: "bold", textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.3, cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 }, valign: "middle" },
    headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: "normal", halign: "center", fontSize: comEscola ? 7 : 8 },
    columnStyles: colunas,
    didParseCell: (d) => {
      if (d.section === "head") d.cell.styles.fillColor = [255, 255, 255];
    },
  });
  return doc.lastAutoTable.finalY;
}

/** Tamanho da assinatura no PDF: até 60 × 20 mm, sem distorcer. */
function medidasAssinatura(doc, dataUrl) {
  try {
    const p = doc.getImageProperties(dataUrl);
    const escala = Math.min(60 / p.width, 20 / p.height);
    return { largura: p.width * escala, altura: p.height * escala, formato: /image\/jpe?g/.test(dataUrl.slice(0, 30)) ? "JPEG" : "PNG" };
  } catch {
    return null;
  }
}

function garantirEspaco(doc, y, necessario) {
  if (y + necessario > PAGINA.altura - PAGINA.base) {
    doc.addPage();
    return PAGINA.topo;
  }
  return y;
}

/**
 * @param {object} p
 * @param {object} p.processo     processo (nome, ano_letivo, edital_numero, regras)
 * @param {object} p.snapshot     versão da classificação ({resultado, etapa, publicada, publicada_em, versao})
 * @param {string} p.escolaNome
 * @param {string} [p.logo]       dataURL do brasão (canto esquerdo)
 * @param {string} [p.logoDireita] dataURL da logo SEDUC/Governo do Ceará (canto direito)
 * @param {string} [p.cursoId]    gera só um curso
 */
export function construirPdfResultadoOficial({ processo, snapshot, escolaNome, logo, logoDireita, cursoId, assinatura, faixaRodape }) {
  const cfg = configDocumento(processo, escolaNome);
  const casas = Number(cfg.casas_decimais) || 5;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const { largura, margem } = PAGINA;
  const larguraUtil = largura - 2 * margem;

  const todos = snapshot.resultado.cursos;
  const cursos = cursoId ? todos.filter((c) => c.curso_id === cursoId) : todos;
  // Coluna da escola de origem só quando alguma inscrição do documento tem escola.
  const comEscola = cursos.some((c) => c.modalidades.some((m) => [...m.aprovados, ...m.espera].some((e) => e.escola_origem)));
  const final = snapshot.publicada && snapshot.etapa === "final";
  const resultadoTexto = final ? "Resultado Final, após recursos," : "Resultado Preliminar";
  const abertura = preencherTexto(cfg.abertura || TEMPLATE_ABERTURA, {
    escola: cfg.escola_nome_completo || escolaNome,
    diretor: cfg.diretor,
    edital: processo?.edital_numero || "",
    resultado: resultadoTexto,
    cursos: listaCursos(todos.map((c) => c.curso)),
    ano: processo?.ano_letivo || "",
  });

  cursos.forEach((curso, ci) => {
    if (ci > 0) doc.addPage();
    const cor = corDoCurso(curso.curso);
    let y = PAGINA.topo + 2;

    y = paragrafo(doc, abertura, margem, y + 3, larguraUtil) + 1.5;
    for (const bloco of String(cfg.complemento || "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)) {
      y = garantirEspaco(doc, y, 12);
      y = paragrafo(doc, bloco.replace(/\n/g, " "), margem, y + 3, larguraUtil) + 1.5;
    }

    // Quadro-resumo do curso
    y = garantirEspaco(doc, y + 6, 50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(`CURSO TÉCNICO EM ${curso.curso.toUpperCase()}`, largura / 2, y + 3, { align: "center" });
    const categorias = ordenarCategorias(curso.modalidades);
    const resumo = categorias.map((m) => {
      const inscritos = [...m.aprovados, ...m.espera].filter((e) => e.origem === "propria").length;
      return { m, vagas: m.vagas_base, inscritos, selecionados: m.preenchidas };
    });
    const total = resumo.reduce((t, r) => ({ vagas: t.vagas + r.vagas, inscritos: t.inscritos + r.inscritos, selecionados: t.selecionados + r.selecionados }), { vagas: 0, inscritos: 0, selecionados: 0 });
    autoTable(doc, {
      startY: y + 5,
      head: [["CATEGORIA", "NÚMERO DE VAGAS", "Nº DE INSCRITOS", "Nº DE SELECIONADOS"]],
      body: [
        ...resumo.map((r) => [rotulo(r.m, "resumo"), dois(r.vagas), dois(r.inscritos), dois(r.selecionados)]),
        ["TOTAL", dois(total.vagas), dois(total.inscritos), dois(total.selecionados)],
      ],
      theme: "grid",
      margin: { left: margem, right: margem, top: PAGINA.topo, bottom: PAGINA.base },
      styles: { font: "helvetica", fontSize: 7.5, fontStyle: "bold", textColor: [0, 0, 0], lineColor: cor, lineWidth: 0.25, cellPadding: 0.9 },
      headStyles: { fillColor: cor, textColor: [255, 255, 255], halign: "center", valign: "middle" },
      columnStyles: { 0: { halign: "left" }, 1: { halign: "center", cellWidth: 34 }, 2: { halign: "center", cellWidth: 28 }, 3: { halign: "center", cellWidth: 36 } },
    });
    y = doc.lastAutoTable.finalY + 6;

    // Listas por categoria
    for (const m of categorias) {
      const nome = `CURSO TÉCNICO EM ${curso.curso.toUpperCase()} - CATEGORIA: ${rotulo(m, "faixa")}`;
      y = garantirEspaco(doc, y, 34);
      y = faixa(doc, nome, cor, y);

      if (!m.aprovados.length && !m.espera.length) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.text("SEM INSCRIÇÕES", largura / 2, y + 12, { align: "center" });
        y += 22;
        continue;
      }

      y = tituloLista(doc, "CANDIDATOS CLASSIFICADOS", y + 0.5);
      if (m.aprovados.length) {
        y = tabelaCandidatos(doc, m.aprovados, y, { cabecalho: true, casas, comEscola }) + 6;
      } else {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text("Nenhum candidato classificado nesta categoria.", largura / 2, y + 4, { align: "center" });
        y += 10;
      }

      if (m.espera.length) {
        y = garantirEspaco(doc, y, 30);
        y = faixa(doc, nome, cor, y);
        y = tituloLista(doc, "CANDIDATOS CLASSIFICÁVEIS - LISTA DE ESPERA", y + 0.5);
        y = tabelaCandidatos(doc, m.espera, y, { cabecalho: !m.aprovados.length, casas, inicio: m.aprovados.length, comEscola }) + 6;
      }
    }

    // Local, data e assinatura ao final do documento
    if (ci === cursos.length - 1) {
      const imagem = assinatura && cfg.usar_assinatura_imagem !== false ? medidasAssinatura(doc, assinatura) : null;
      y = garantirEspaco(doc, y, 34 + (imagem ? imagem.altura : 0));
      const quando = snapshot.publicada_em || new Date();
      doc.setFont("times", "normal");
      doc.setFontSize(11);
      doc.text(`${cfg.cidade ? `${cfg.cidade}, ` : ""}${dataPorExtenso(quando)}.`, largura - margem, y + 4, { align: "right" });
      if (cfg.assinatura_nome || imagem) {
        const xa = margem + 45;
        let ya = y + 18;
        if (imagem) {
          // a assinatura fica sobre a linha, centralizada no nome
          const topo = y + 8;
          try {
            doc.addImage(assinatura, imagem.formato, xa - imagem.largura / 2, topo, imagem.largura, imagem.altura);
          } catch {
            /* imagem inválida: segue sem ela */
          }
          ya = topo + imagem.altura + 5;
        }
        doc.setLineWidth(0.2);
        doc.line(xa - 35, ya - 4, xa + 35, ya - 4);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        if (cfg.assinatura_nome) doc.text(cfg.assinatura_nome, xa, ya, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        for (const linha of [cfg.assinatura_cargo, ...(cfg.assinatura_linhas || [])].filter(Boolean)) {
          ya += 3.8;
          doc.text(linha, xa, ya, { align: "center" });
        }
      }
    }
  });

  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    cabecalhoRodape(doc, cfg, logo, logoDireita, faixaRodape);
    if (!snapshot.publicada) marcaDagua(doc, "PRÉVIA — NÃO PUBLICADO");
  }
  doc.setProperties({ title: `${processo?.nome || "Processo seletivo"} — ${resultadoTexto.replace(/,$/, "")}`, creator: "LogZélia" });
  return doc;
}

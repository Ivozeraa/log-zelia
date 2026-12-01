// Prepara a foto/escaneamento da assinatura para o PDF: reduz o tamanho,
// torna o fundo claro transparente e recorta as margens vazias.

/** Pixels quase brancos viram transparentes (RGBA, altera o array recebido). */
export function clarearFundo(rgba, limiar = 225) {
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const claro = Math.min(r, g, b);
    if (claro >= limiar) rgba[i + 3] = 0;
    else if (claro >= limiar - 40) rgba[i + 3] = Math.round(rgba[i + 3] * ((limiar - claro) / 40)); // borda suave
  }
  return rgba;
}

/** Caixa (x, y, largura, altura) dos pixels visíveis; null se a imagem ficou vazia. */
export function areaVisivel(rgba, largura, altura) {
  let x0 = largura, y0 = altura, x1 = -1, y1 = -1;
  for (let y = 0; y < altura; y += 1) {
    for (let x = 0; x < largura; x += 1) {
      if (rgba[(y * largura + x) * 4 + 3] > 16) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const folga = 6;
  x0 = Math.max(0, x0 - folga); y0 = Math.max(0, y0 - folga);
  x1 = Math.min(largura - 1, x1 + folga); y1 = Math.min(altura - 1, y1 + folga);
  return { x: x0, y: y0, largura: x1 - x0 + 1, altura: y1 - y0 + 1 };
}

const carregarImagem = (arquivo) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(arquivo);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Não foi possível abrir a imagem. Use PNG ou JPG.")); };
  img.src = url;
});

/** Arquivo PNG pronto para enviar (até 1000 × 400 px, fundo transparente). */
export async function prepararAssinatura(arquivo) {
  if (!/^image\/(png|jpe?g)$/.test(arquivo?.type || "")) throw new Error("Envie uma imagem PNG ou JPG.");
  if (arquivo.size > 8 * 1024 * 1024) throw new Error("Imagem muito grande (máximo 8 MB).");
  const img = await carregarImagem(arquivo);
  const escala = Math.min(1, 1000 / img.width, 400 / img.height);
  const largura = Math.max(1, Math.round(img.width * escala));
  const altura = Math.max(1, Math.round(img.height * escala));
  const tela = document.createElement("canvas");
  tela.width = largura; tela.height = altura;
  const ctx = tela.getContext("2d");
  ctx.drawImage(img, 0, 0, largura, altura);
  const dados = ctx.getImageData(0, 0, largura, altura);
  clarearFundo(dados.data);
  const area = areaVisivel(dados.data, largura, altura);
  if (!area) throw new Error("Não encontramos a assinatura na imagem. Use foto com fundo claro e traço escuro.");
  ctx.putImageData(dados, 0, 0);
  const recorte = document.createElement("canvas");
  recorte.width = area.largura; recorte.height = area.altura;
  recorte.getContext("2d").drawImage(tela, area.x, area.y, area.largura, area.altura, 0, 0, area.largura, area.altura);
  return await new Promise((resolve, reject) => recorte.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao preparar a imagem."))), "image/png"));
}

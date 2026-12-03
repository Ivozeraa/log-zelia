const LIMITE = 5 * 1024 * 1024;

/** Reduz uma foto para no máximo `larguraMax` px e converte para WebP. */
export async function reduzirImagem(arquivo, larguraMax = 1920) {
  if (!arquivo?.type?.startsWith("image/")) throw new Error("Escolha um arquivo de imagem (JPG, PNG ou WebP).");
  const bitmap = await createImageBitmap(arquivo);
  const escala = Math.min(1, larguraMax / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  for (const qualidade of [0.85, 0.7, 0.55]) {
    const blob = await new Promise((r) => canvas.toBlob(r, "image/webp", qualidade));
    if (blob && blob.size <= LIMITE) return blob;
  }
  throw new Error("A foto continua grande demais mesmo reduzida. Use uma imagem menor.");
}

// Texto rico dos avisos: só formatação simples, sem atributos.
const ALLOWED_TAGS = new Set(["B", "STRONG", "I", "EM", "U", "BR", "P", "UL", "OL", "LI"]);
const DROP_TAGS = new Set(["SCRIPT", "STYLE", "TEMPLATE", "IFRAME", "OBJECT", "EMBED", "NOSCRIPT"]);

export const sanitizeRichText = (value) => {
  if (!value || typeof document === "undefined") return value || "";
  const doc = new DOMParser().parseFromString(value, "text/html");
  const sanitizeNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return;
    if (node.nodeType !== Node.ELEMENT_NODE || DROP_TAGS.has(node.tagName)) {
      node.remove();
      return;
    }
    // Limpa os filhos antes de desembrulhar: senão eles sobem sem passar pelo filtro.
    Array.from(node.childNodes).forEach(sanitizeNode);
    if (!ALLOWED_TAGS.has(node.tagName)) {
      node.replaceWith(...node.childNodes);
      return;
    }
    Array.from(node.attributes).forEach((attribute) => node.removeAttribute(attribute.name));
  };
  Array.from(doc.body.childNodes).forEach(sanitizeNode);
  return doc.body.innerHTML;
};

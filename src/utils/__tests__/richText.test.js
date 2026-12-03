// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { sanitizeRichText } from "../richText";

describe("sanitizeRichText", () => {
  it("mantém a formatação permitida e tira atributos", () => {
    expect(sanitizeRichText('<p class="x"><b onclick="y">Oi</b></p>')).toBe("<p><b>Oi</b></p>");
  });

  it("limpa o conteúdo de tags desembrulhadas", () => {
    const html = sanitizeRichText('<div><img src=x onerror="alert(1)"><span><a href="javascript:1">link</a></span></div>');
    expect(html).toBe("link");
  });

  it("remove script e style com o conteúdo", () => {
    expect(sanitizeRichText("<script>alert(1)</script><style>p{}</style><p>ok</p>")).toBe("<p>ok</p>");
  });
});

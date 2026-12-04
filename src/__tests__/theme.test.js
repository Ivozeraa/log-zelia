// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyTheme, aoMudarTemaDoAparelho, salvarTema, temaAtual } from "../theme";

let escuro;
let ouvintes;
beforeEach(() => {
  localStorage.clear();
  escuro = false;
  ouvintes = [];
  window.matchMedia = vi.fn(() => ({
    get matches() { return escuro; },
    addEventListener: (_, f) => ouvintes.push(f),
    removeEventListener: (_, f) => { ouvintes = ouvintes.filter((o) => o !== f); },
  }));
});
afterEach(() => document.documentElement.classList.remove("dark"));

describe("tema", () => {
  it("sem escolha salva segue o aparelho", () => {
    expect(temaAtual()).toBe("light");
    escuro = true;
    expect(temaAtual()).toBe("dark");
  });

  it("a escolha salva vence o aparelho", () => {
    escuro = true;
    salvarTema("light");
    expect(temaAtual()).toBe("light");
  });

  it("acompanha a troca do aparelho só sem escolha salva", () => {
    const cb = vi.fn();
    const parar = aoMudarTemaDoAparelho(cb);
    escuro = true;
    ouvintes.forEach((f) => f());
    expect(cb).toHaveBeenCalledWith("dark");
    salvarTema("light");
    ouvintes.forEach((f) => f());
    expect(cb).toHaveBeenCalledTimes(1);
    parar();
    expect(ouvintes).toHaveLength(0);
  });

  it("da chave antiga só aproveita o escuro escolhido no botão", () => {
    escuro = true;
    localStorage.setItem("theme", "light");
    expect(temaAtual()).toBe("dark");
    escuro = false;
    localStorage.setItem("theme", "dark");
    expect(temaAtual()).toBe("dark");
    salvarTema("light");
    expect(localStorage.getItem("theme")).toBeNull();
    expect(temaAtual()).toBe("light");
  });

  it("applyTheme marca o html", () => {
    applyTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    applyTheme("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});

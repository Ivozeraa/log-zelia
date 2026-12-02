// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../hooks/useSchool", () => ({ useSchool: () => ({ school: null, isGlobalAdmin: false, loading: false }) }));
const { Settings } = await import("../../../pages/Settings");
const { aplicarAcessibilidade, lerPreferencias } = await import("../../../acessibilidade");

const raiz = document.documentElement;
beforeEach(() => { localStorage.clear(); raiz.className = ""; raiz.style.fontSize = ""; });
afterEach(cleanup);

describe("Configurações · Acessibilidade", () => {
  it("aumenta o texto da página inteira e guarda a escolha", async () => {
    const user = userEvent.setup();
    render(<Settings />);
    const grande = screen.getByRole("radio", { name: /Grande$/ });
    await user.click(grande);
    expect(grande.getAttribute("aria-checked")).toBe("true");
    expect(raiz.style.fontSize).toBe("125%");
    expect(lerPreferencias().tamanhoTexto).toBe("grande");
    await user.click(screen.getByRole("radio", { name: /Padrão/ }));
    expect(raiz.style.fontSize).toBe("");
  });

  it("liga as opções como classes no <html> e restaura o padrão", async () => {
    const user = userEvent.setup();
    render(<Settings />);
    expect(screen.queryByRole("button", { name: /Restaurar padrão/ })).toBeNull();
    for (const nome of ["Alto contraste", "Espaçamento de texto ampliado", "Sublinhar links", "Destacar o foco do teclado", "Reduzir animações"]) {
      await user.click(screen.getByRole("switch", { name: new RegExp(nome) }));
    }
    expect([...raiz.classList].sort()).toEqual(["alto-contraste", "foco-destacado", "reduce-motion", "sublinhar-links", "texto-espacado"]);
    expect(screen.getByRole("switch", { name: /Alto contraste/ }).getAttribute("aria-checked")).toBe("true");
    await user.click(screen.getByRole("button", { name: /Restaurar padrão/ }));
    expect(raiz.className).toBe("");
  });

  it("aplica o que estava salvo ao abrir o site (inclusive a opção antiga de animações)", () => {
    localStorage.setItem("animationsDisabled", "true");
    aplicarAcessibilidade();
    expect(raiz.classList.contains("reduce-motion")).toBe(true);
    localStorage.setItem("logzelia:acessibilidade", JSON.stringify({ tamanhoTexto: "muito-grande", reduzirAnimacoes: false, altoContraste: true }));
    aplicarAcessibilidade();
    expect(raiz.style.fontSize).toBe("140%");
    expect(raiz.classList.contains("alto-contraste")).toBe(true);
    expect(raiz.classList.contains("reduce-motion")).toBe(false);
  });
});

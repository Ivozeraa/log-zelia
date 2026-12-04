// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const rpc = vi.fn();
vi.mock("../../utils/supabase", () => ({
  supabase: {},
  supabasePublico: {
    rpc: (...args) => rpc(...args),
    storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  },
}));

import { SiteEscola } from "../SiteEscola";

const dados = {
  numeros: { alunos: 518, turmas: 12, professores: 31 },
  agenda: [{ data: "2026-12-10", tipo: "evento_letivo", nome: "Reunião de pais" }],
  selecao: { ano_letivo: 2027, status: "inscricoes", inscricao_inicio: "2026-11-01", inscricao_fim: "2026-12-20", edital_numero: "04/2026",
    edital_url: "https://x.gov.br/edital.pdf", resultado_crede_url: null, vagas: [{ curso: "Enfermagem", quantidade: 45 }], preliminar_em: null, final_em: null },
  destaques: [],
  noticias: [{ id: "n1", titulo: "Feira de ciências", resumo: "Resumo", categoria: "evento", imagem_path: null, destaque: true, publicado_em: "2026-12-01T10:00:00Z", autor_nome: null }],
};

const abrir = (rota = "/") => render(
  <MemoryRouter initialEntries={[rota]}>
    <Routes><Route path="/" element={<SiteEscola />} /><Route path="/escola/:slug" element={<SiteEscola />} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => { rpc.mockReset(); window.matchMedia = vi.fn(() => ({ matches: false })); });
afterEach(cleanup);

describe("SiteEscola", () => {
  it("mostra a escola, os números do LogView e o contato", async () => {
    rpc.mockResolvedValue({ data: dados, error: null });
    abrir();
    expect(await screen.findByText("518")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Irmã Ana Zélia/);
    expect(screen.getByText("Fale com a escola.")).toBeTruthy();
    expect(screen.getByText("Reunião de pais")).toBeTruthy();
    expect(screen.getByText("Feira de ciências")).toBeTruthy();
    expect(rpc).toHaveBeenCalledWith("site_publico", { p_escola_id: "56c11ba4-8487-4a9a-97e0-126a432289e3" });
  });

  it("com a RPC falhando, mantém o conteúdo fixo e esconde a agenda", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
    abrir();
    expect(await screen.findByText("Fale com a escola.")).toBeTruthy();
    expect(screen.getByText("Enfermagem")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Agenda da escola" })).toBeNull();
  });

  it("carrossel: avança, pausa e usa os slides padrão sem destaques", async () => {
    rpc.mockResolvedValue({ data: dados, error: null });
    abrir();
    await screen.findByText("518");
    const slides = [...document.querySelectorAll('[aria-roledescription="slide"]')];
    expect(slides).toHaveLength(3);
    expect(slides[0].getAttribute("aria-hidden")).toBe("false");
    await userEvent.click(screen.getByRole("button", { name: "Próximo slide" }));
    expect([...document.querySelectorAll('[aria-roledescription="slide"]')][1].getAttribute("aria-hidden")).toBe("false");
    await userEvent.click(screen.getByRole("button", { name: "Pausar carrossel" }));
    expect(screen.getByRole("button", { name: "Tocar carrossel" })).toBeTruthy();
  });

  it("botão do edital só aparece com link", async () => {
    rpc.mockResolvedValue({ data: dados, error: null });
    abrir();
    const secao = await screen.findByRole("region", { name: /Seleção 2027/ });
    expect(within(secao).getByRole("link", { name: "Ler o edital" }).getAttribute("href")).toBe("https://x.gov.br/edital.pdf");
    cleanup();
    rpc.mockResolvedValue({ data: { ...dados, selecao: { ...dados.selecao, edital_url: null } }, error: null });
    abrir();
    const outra = await screen.findByRole("region", { name: /Seleção 2027/ });
    expect(within(outra).queryByRole("link", { name: "Ler o edital" })).toBeNull();
  });

  it("mostra a oferta de 2027 com link para a página de cada curso", async () => {
    rpc.mockResolvedValue({ data: dados, error: null });
    abrir();
    const cursos = await screen.findByRole("heading", { name: "Cursos técnicos" });
    const secao = cursos.closest("section");
    expect(within(secao).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Comércio", "Eletrotécnica", "Enfermagem", "Inteligência Artificial"]);
    expect(within(secao).queryByText("Administração")).toBeNull();
    expect(within(secao).getAllByRole("link", { name: /Conhecer o curso/ }).map((l) => l.getAttribute("href")))
      .toEqual(["/cursos/comercio", "/cursos/eletrotecnica", "/cursos/enfermagem", "/cursos/inteligencia-artificial"]);
    expect(within(secao).getByText("45 vagas")).toBeTruthy();
    expect(screen.getAllByText(/7h10 às 16h40/).length).toBeGreaterThan(0);
  });

  it("escola desconhecida mostra site em construção", () => {
    abrir("/escola/naoexiste");
    expect(screen.getByText("Site em construção")).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("menu: abre a gaveta, fecha com Esc e com o véu", async () => {
    rpc.mockResolvedValue({ data: dados, error: null });
    const user = userEvent.setup();
    abrir();
    await screen.findByText("518");
    const botao = screen.getByRole("button", { name: "Abrir menu" });
    expect(botao.getAttribute("aria-expanded")).toBe("false");
    await user.click(botao);
    const menu = screen.getByRole("navigation", { name: "Menu" });
    expect(within(menu).getByRole("link", { name: /Seleção/ })).toBeTruthy();
    expect(document.body.style.overflow).toBe("hidden");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("navigation", { name: "Menu" })).toBeNull();
    expect(document.body.style.overflow).toBe("");
    await user.click(screen.getByRole("button", { name: "Abrir menu" }));
    await user.click(screen.getAllByRole("button", { name: "Fechar menu" })[0]);
    expect(screen.queryByRole("navigation", { name: "Menu" })).toBeNull();
  });
});

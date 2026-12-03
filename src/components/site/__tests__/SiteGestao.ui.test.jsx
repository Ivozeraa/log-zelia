// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("../../../utils/supabase", () => ({ supabase: {}, supabasePublico: { storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) } } }));
vi.mock("../../../hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1", nome: "Coord", role_id: 2, escola_id: "esc" }, loading: false }) }));
vi.mock("../../../hooks/useSchool", () => ({ useSchool: () => ({ school: { id: "esc", nome: "Zélia" } }) }));
vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

let destaques;
let noticias;
vi.mock("../../../services/siteService", () => ({
  listarDestaques: vi.fn(async () => destaques),
  listarNoticias: vi.fn(async () => noticias),
  salvarDestaque: vi.fn(async (d) => ({ id: d.id || "novo", ordem: 0, ...d })),
  excluirDestaque: vi.fn(async () => {}),
  moverDestaque: vi.fn(async () => {}),
  salvarNoticia: vi.fn(async (n) => ({ id: n.id || "nova", publicado_em: "2026-12-03T10:00:00Z", ...n })),
  excluirNoticia: vi.fn(async () => {}),
  enviarImagem: vi.fn(async () => "esc/foto.webp"),
}));

const service = await import("../../../services/siteService");
const { SiteEscolaGestao } = await import("../../../pages/SiteEscolaGestao");

const abrir = () => render(<MemoryRouter><SiteEscolaGestao /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  destaques = [{ id: "d1", escola_id: "esc", titulo: "Seleção 2027", tema: "dourado", ordem: 0, publicado: true, botao_rotulo: "Ver", botao_link: "#selecao" }];
  noticias = [{ id: "n1", escola_id: "esc", titulo: "Feira de ciências", categoria: "evento", publicado: true, publicado_em: "2026-12-01T10:00:00Z" }];
});
afterEach(cleanup);

describe("Gestão → Site da escola", () => {
  it("lista slides e notícias", async () => {
    abrir();
    expect(await screen.findByText("Seleção 2027")).toBeTruthy();
    expect(screen.getByText("Feira de ciências")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ver o site/ }).getAttribute("href")).toBe("/");
  });

  it("recusa link inválido no slide", async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(await screen.findByRole("button", { name: /Novo slide/ }));
    const janela = screen.getByRole("dialog");
    await user.type(within(janela).getByLabelText("Título"), "Feira de profissões");
    await user.type(within(janela).getByLabelText("Texto do botão"), "Saiba mais");
    await user.type(within(janela).getByLabelText("Link do botão"), "javascript:alert(1)");
    await user.click(within(janela).getByRole("button", { name: "Salvar slide" }));
    expect(within(janela).getByRole("alert").textContent).toMatch(/link/i);
    expect(service.salvarDestaque).not.toHaveBeenCalled();
    await user.clear(within(janela).getByLabelText("Link do botão"));
    await user.type(within(janela).getByLabelText("Link do botão"), "#noticias");
    await user.click(within(janela).getByRole("button", { name: "Salvar slide" }));
    await waitFor(() => expect(service.salvarDestaque).toHaveBeenCalledWith(expect.objectContaining({ escola_id: "esc", titulo: "Feira de profissões", botao_link: "#noticias" })));
  });

  it("publicar/ocultar inverte o slide", async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(await screen.findByRole("button", { name: "Ocultar Seleção 2027" }));
    await waitFor(() => expect(service.salvarDestaque).toHaveBeenCalledWith(expect.objectContaining({ id: "d1", publicado: false })));
  });

  it("notícia exige título com 3 letras", async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(await screen.findByRole("button", { name: /Nova notícia/ }));
    const janela = screen.getByRole("dialog");
    await user.type(within(janela).getByLabelText("Título"), "Oi");
    await user.click(within(janela).getByRole("button", { name: "Salvar notícia" }));
    expect(within(janela).getByRole("alert").textContent).toMatch(/3 caracteres/);
    expect(service.salvarNoticia).not.toHaveBeenCalled();
  });
});

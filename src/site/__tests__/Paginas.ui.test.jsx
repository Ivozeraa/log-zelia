// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const rpc = vi.fn();
vi.mock("../../utils/supabase", () => ({
  supabase: {},
  supabasePublico: { rpc: (...a) => rpc(...a), storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) } },
}));

import { PaginaNoticias } from "../PaginaNoticias";
import { PaginaNoticia } from "../PaginaNoticia";
import { PaginaSelecao } from "../PaginaSelecao";
import { PaginaCurso } from "../PaginaCurso";

const abrir = (rota) => render(
  <MemoryRouter initialEntries={[rota]}>
    <Routes>
      <Route path="/noticias" element={<PaginaNoticias />} />
      <Route path="/noticias/:id" element={<PaginaNoticia />} />
      <Route path="/selecao" element={<PaginaSelecao />} />
      <Route path="/cursos/:curso" element={<PaginaCurso />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => { rpc.mockReset(); window.scrollTo = vi.fn(); });
afterEach(cleanup);

describe("páginas públicas", () => {
  it("lista as notícias com link para cada uma", async () => {
    rpc.mockResolvedValue({ data: { total: 1, itens: [{ id: "n1", titulo: "Feira de ciências", categoria: "evento", publicado_em: "2026-12-01T10:00:00Z" }] }, error: null });
    abrir("/noticias");
    expect((await screen.findByRole("link", { name: /Feira de ciências/ })).getAttribute("href")).toBe("/noticias/n1");
    expect(rpc).toHaveBeenCalledWith("site_noticias", { p_escola_id: "56c11ba4-8487-4a9a-97e0-126a432289e3", p_pagina: 1 });
  });

  it("notícia mostra parágrafos como texto, sem interpretar HTML", async () => {
    rpc.mockResolvedValue({ data: { id: "n1", titulo: "Feira", categoria: "evento", publicado_em: "2026-12-01T10:00:00Z", corpo: "Primeiro.\n\n<script>alert(1)</script>" }, error: null });
    abrir("/noticias/n1");
    expect(await screen.findByText("Primeiro.")).toBeTruthy();
    expect(screen.getByText("<script>alert(1)</script>")).toBeTruthy();
    expect(document.querySelector("article script")).toBeNull();
  });

  it("notícia inexistente avisa e oferece voltar", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    abrir("/noticias/x");
    expect(await screen.findByText("Notícia não encontrada")).toBeTruthy();
  });

  it("sem resultado publicado, não mostra lista", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    abrir("/selecao");
    expect(await screen.findByText("O resultado ainda não foi publicado")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("resultado publicado: busca por nome e filtro por curso", async () => {
    rpc.mockResolvedValue({ data: { etapa: "final", publicada_em: "2026-12-20T10:00:00Z", ano_letivo: 2027, resultado_crede_url: "https://crede.gov.br/r.pdf", linhas: [
      { curso: "Enfermagem", modalidade: "Ampla", posicao: 1, nome: "Ana Souza", media: 9.1, situacao: "aprovado" },
      { curso: "Enfermagem", modalidade: "Ampla", posicao: 1, nome: "Beto Lima", media: 8, situacao: "lista_espera" },
      { curso: "Informática", modalidade: "Ampla", posicao: 1, nome: "Caio Reis", media: 8.5, situacao: "aprovado" },
    ] }, error: null });
    const user = userEvent.setup();
    abrir("/selecao");
    expect(await screen.findByText("Ana Souza")).toBeTruthy();
    expect(screen.getByRole("link", { name: /CREDE/ }).getAttribute("href")).toBe("https://crede.gov.br/r.pdf");
    await user.selectOptions(screen.getByLabelText("Curso"), "Informática");
    expect(screen.queryByText("Ana Souza")).toBeNull();
    expect(screen.getByText("Caio Reis")).toBeTruthy();
    await user.selectOptions(screen.getByLabelText("Curso"), "");
    await user.type(screen.getByLabelText("Buscar pelo nome"), "beto");
    expect(screen.getByText("Beto Lima")).toBeTruthy();
    expect(screen.queryByText("Caio Reis")).toBeNull();
  });
  it("página do curso mostra disciplinas, vagas, edital e os outros cursos", async () => {
    rpc.mockResolvedValue({ data: { selecao: { edital_url: "https://x.gov.br/edital.pdf", vagas: [{ curso: "comércio", quantidade: 45 }] } }, error: null });
    abrir("/cursos/comercio");
    expect(screen.getByRole("heading", { level: 1, name: "Comércio" })).toBeTruthy();
    expect(screen.getByText("Gestão de Vendas e Marketing")).toBeTruthy();
    expect(await screen.findByText("45 por ano")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ler o edital" }).getAttribute("href")).toBe("https://x.gov.br/edital.pdf");
    const outros = screen.getByRole("navigation", { name: "Outros cursos" });
    expect(within(outros).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/cursos/eletrotecnica", "/cursos/enfermagem", "/cursos/inteligencia-artificial"]);
    expect(document.title).toContain("Comércio");
  });

  it("curso inexistente mostra aviso com link para os cursos", () => {
    rpc.mockResolvedValue({ data: null, error: null });
    abrir("/cursos/administracao");
    expect(screen.getByRole("heading", { name: "Curso não encontrado" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ver os cursos" }).getAttribute("href")).toBe("/#cursos");
  });
});

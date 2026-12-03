# Site da escola — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar a landing do LogView pelo site da EEEP Irmã Ana Zélia (Modelo 4), com carrossel e notícias editáveis em Gestão e dados vindos do LogView.

**Architecture:** Conteúdo institucional em `src/site/escolas/<slug>.js`; conteúdo da escola em `site_destaques`/`site_noticias` (RLS por `private.can_manage_school`) e imagens no bucket público `site-escola`; o público lê tudo por RPCs `security definer` liberadas para anon, que só devolvem campos públicos.

**Tech Stack:** React 19, Vite 7, Tailwind v4, Supabase (Postgres, Storage, RLS), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-03-site-escola-design.md`

## Global Constraints

- Visual = Modelo 4 (`#artboard-V1Carrossel`): Montserrat nos títulos, Inter no texto, verde `#15803d`, dourado `#fbbf24`, rodapé `#0b1f15`; só tema claro.
- Carrossel: troca a cada 6000 ms, botão pausar/tocar, setas, bolinhas; parado com `prefers-reduced-motion: reduce`.
- Texto do banco é sempre renderizado como texto (nunca `dangerouslySetInnerHTML`).
- Links salvos (`botao_link`, `edital_url`, `resultado_crede_url`) aceitam só `#…`, `/…` (não `//`) ou `https://…`.
- Lista pública da Seleção: só posição, nome, curso, modalidade, média e situação; só de classificação `publicada = true`.
- Imagens: reduzidas no navegador para ≤ 1920 px de largura, WebP, ≤ 5 MB; caminho `<escola_id>/<uuid>.webp`.
- Papéis que gerenciam: 1, 2, 3 (`ProtectedRoute allowedRoles={[1, 2, 3]}`).

## Review Focus

- RPC pública chamada com escola inexistente ou inativa → devolve `null`, o site mostra só o conteúdo fixo (teste em Task 1 e Task 3).
- Nenhuma classificação publicada → `/selecao` mostra "O resultado ainda não foi publicado" e nada de lista (Task 1 banco, Task 6 UI).
- Destaque com `fim_em` no passado ou `inicio_em` no futuro → não aparece (Task 1).
- Link com `javascript:` ou `//site.com` → rejeitado pelo banco e pelo formulário (Task 1, Task 2, Task 5).
- Carrossel sem nenhum destaque publicado → usa os 3 slides padrão da configuração (Task 3).

---

### Task 1: Banco do site

**Files:**
- Create: `supabase/migrations/20261203210000_site_escola.sql`

**Interfaces:**
- Produces (todas `security definer`, `search_path = ''`, `grant execute … to anon, authenticated`):
  - `site_publico(p_escola_id uuid) returns jsonb` → `null` se escola não existe/inativa; senão `{numeros:{alunos,turmas,professores}, agenda:[{data,tipo,nome}] (≤6, data ≥ hoje), selecao:{ano_letivo,status,inscricao_inicio,inscricao_fim,edital_numero,edital_url,resultado_crede_url,vagas:[{curso,quantidade}],preliminar_em,final_em}|null, destaques:[{id,chapeu,titulo,texto,botao_rotulo,botao_link,imagem_path,tema}], noticias:[{id,titulo,resumo,categoria,imagem_path,destaque,publicado_em,autor_nome}] (≤4)}`
  - `site_noticias(p_escola_id uuid, p_pagina int default 1) returns jsonb` → `{total, itens:[…mesmo formato de noticias…]}`, 12 por página.
  - `site_noticia(p_escola_id uuid, p_id uuid) returns jsonb` → notícia publicada com `corpo`, ou `null`.
  - `site_selecao_resultado(p_escola_id uuid) returns jsonb` → `null` sem publicação; senão `{etapa, publicada_em, ano_letivo, resultado_crede_url, linhas:[{curso, modalidade, posicao, nome, media, situacao}]}` (`situacao` ∈ `aprovado`, `lista_espera`), lendo `resultado->cursos[]->modalidades[]->aprovados[]/espera[]` do snapshot publicado mais recente (`publicada_em desc`).
- Tabelas `site_destaques`, `site_noticias` com as colunas e limites do spec; `selecao_processos.edital_url`, `selecao_processos.resultado_crede_url`; bucket `site-escola` (público).

- [ ] **Step 1:** Escrever a migração: colunas novas em `selecao_processos` com check de link; função `private.link_site_valido(text) returns boolean` (regex `^(#[^\s]*|/[^/\s][^\s]*|/|https://[^\s]+)$`); tabelas com RLS (select/insert/update/delete por `private.can_manage_school(escola_id)`), trigger de `updated_at` e `created_by default auth.uid()`; bucket e políticas de `storage.objects` para `bucket_id = 'site-escola'` exigindo `(storage.foldername(name))[1] ~ uuid` e `can_manage_school(… ::uuid)`; as quatro RPCs; `revoke all` das tabelas para anon.
- [ ] **Step 2:** Aplicar com `apply_migration` (nome `site_escola`).
- [ ] **Step 3:** Testes com rollback (bloco `do $$ … raise exception 'ok' $$`): anon não faz `select` em `site_noticias`; anon chama `site_publico` da Zélia e recebe `numeros.alunos > 0`; escola aleatória → `null`; destaque com `fim_em` ontem não aparece; `botao_link = 'javascript:alert(1)'` e `'//x.com'` falham; professor (papel 4) não insere; coordenador de Barro não insere na Zélia; `site_selecao_resultado` sem publicação → `null`; com snapshot publicado de teste → chaves de cada linha exatamente as seis públicas.
- [ ] **Step 4:** Commit da migração.

### Task 2: Utilidades do site

**Files:**
- Create: `src/site/util.js`, `src/site/__tests__/util.test.js`

**Interfaces:**
- Produces: `linkValido(link: string) -> boolean` (mesma regra da migração); `paragrafos(texto: string) -> string[]` (divide em linha(s) em branco, remove vazios); `slidesPadrao(config) -> Slide[]` (3 slides: escola, seleção, portal; `Slide = {id, chapeu, titulo, texto, botao_rotulo, botao_link, imagem, tema}`); `urlImagem(path: string|null) -> string|null` (URL pública do bucket `site-escola`); `mapaEmbed(config) / mapaRota(config) -> string`.

- [ ] **Step 1:** Testes: `linkValido` aceita `#selecao`, `/login`, `https://x.gov.br/a.pdf`; recusa `javascript:alert(1)`, `//x.com`, `http://x.com`, `''`. `paragrafos("a\n\nb\n\n\nc")` → `["a","b","c"]`. `slidesPadrao(zelia)` tem 3 itens e o primeiro `botao_link === '#escola'`.
- [ ] **Step 2:** Rodar `npx vitest run src/site` → falha. **Step 3:** implementar. **Step 4:** passa. **Step 5:** commit.

### Task 3: Site público (página inicial)

**Files:**
- Create: `src/site/escolas/zelia.js`, `src/site/escolas/index.js`, `src/site/useSitePublico.js`, `src/site/Carrossel.jsx`, `src/site/secoes.jsx`, `src/site/SiteEscola.jsx`, `src/site/__tests__/SiteEscola.ui.test.jsx`
- Modify: `src/App.jsx` (rotas `/`, `/escola/:slug`), remove `src/pages/Landing.jsx`
- Assets: brasão `src/assets/images/logoEEEP.png`, fachada `escola-frente.webp`/`escola-frente-900.webp`, selo `logoSeducCE.png`.

**Interfaces:**
- Consumes: Task 1 `site_publico`; Task 2 utilidades.
- Produces: `escolaPorSlug(slug?: string) -> Config|null` (sem slug → Zélia); `useSitePublico(escolaId) -> {dados, carregando, erro}`; `<SiteEscola />` lê `useParams().slug`; `<Carrossel slides intervalo={6000} />`.
- Config da Zélia: `escolaId` = id real da escola "EEEP IRMÃ ANA ZELIA DA FONSECA"; contato do spec; cursos Administração, Eletrotécnica, Enfermagem, Informática com cores `#15803d`, `#ca8a04`, `#b91c1c`, `#1d4ed8`.

- [ ] **Step 1:** Testes (mock de `supabasePublico.rpc`): renderiza o nome da escola e "Fale com a escola."; com RPC falhando, ainda mostra contato e cursos e não mostra "Agenda"; carrossel: clicar "Próximo slide" muda o slide visível (`aria-hidden="false"`), "Pausar carrossel" vira "Tocar carrossel"; sem destaques → 3 slides padrão; botão "Ler o edital" só existe com `edital_url`; `/escola/naoexiste` mostra "Site em construção".
- [ ] **Step 2:** rodar → falha. **Step 3:** implementar as seções do Modelo 4 com Tailwind (responsivo: carrossel `h-[520px] md:h-[640px]`, menu em gaveta < md), mapa com `<iframe title="Mapa da escola">` do Google Maps e "Como chegar". **Step 4:** passa + `npm run lint` + `npm run build`. **Step 5:** commit.

### Task 4: Links do edital na Seleção

**Files:**
- Modify: `src/components/selecao/ConfiguracaoSelecao.jsx` (campos "Link do edital" e "Link do resultado da CREDE" junto de "Edital nº"), teste em `src/components/selecao/__tests__/Selecao.ui.test.jsx`.

- [ ] **Step 1:** Teste: digitar `http://x` mostra "Use um link https://" e não salva; `https://…` vai no `patch` de `atualizarProcesso`. **Step 2–4:** implementar com `linkValido`. **Step 5:** commit.

### Task 5: Gestão → "Site da escola"

**Files:**
- Create: `src/services/siteService.js`, `src/pages/SiteEscolaGestao.jsx`, `src/components/site/ModalDestaque.jsx`, `src/components/site/ModalNoticia.jsx`, `src/utils/imagem.js`, teste `src/components/site/__tests__/SiteGestao.ui.test.jsx`
- Modify: `src/App.jsx` (rota `gestao/site`), `src/components/gestao/ui.jsx` (aba "Site da escola", ícone `FaGlobe`), Sidebar `ativoEm`.

**Interfaces:**
- Produces: `listarDestaques(escolaId)`, `salvarDestaque(dados)`, `excluirDestaque(id)`, `moverDestaque(id, direcao: -1|1)`, `listarNoticias(escolaId)`, `salvarNoticia(dados)`, `excluirNoticia(id)`, `enviarImagem(escolaId, file) -> path`; `reduzirImagem(file, larguraMax=1920) -> Promise<Blob>` (WebP).

- [ ] **Step 1:** Testes: aba aparece em Gestão; criar destaque com link inválido mostra erro; publicar/ocultar chama `salvarDestaque` com `publicado` invertido; notícia exige título ≥ 3. **Step 2–4.** **Step 5:** commit.

### Task 6: Notícias e resultado públicos

**Files:**
- Create: `src/site/PaginaNoticias.jsx`, `src/site/PaginaNoticia.jsx`, `src/site/PaginaSelecao.jsx`, teste `src/site/__tests__/Paginas.ui.test.jsx`
- Modify: `src/App.jsx` (rotas `/noticias`, `/noticias/:id`, `/selecao` e as mesmas sob `/escola/:slug`).

- [ ] **Step 1:** Testes: notícia renderiza parágrafos como texto (um `<script>` no corpo aparece como texto); `/selecao` sem publicação mostra "O resultado ainda não foi publicado"; com linhas, filtro por curso e busca por nome reduzem a tabela. **Step 2–4.** **Step 5:** commit, push, CI e deploy Vercel.

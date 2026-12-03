# Site da escola (EEEP Irmã Ana Zélia) — design

Data: 2026-12-03 · Visual aprovado: "Modelo 4: carrossel no início" no canvas
https://claude.ai/artifact/Lj4RJeZPnG613Hg1DPfJdq#artboard-V1Carrossel

## Intenção

A página inicial deixa de vender "o sistema LogView" e passa a ser o site oficial da
EEEP Irmã Ana Zélia da Fonseca (Milagres, CE). O site tem que servir alunos,
pais/responsáveis e professores no dia a dia, e quem quer estudar na escola. As
portas do LogView (Portal do aluno e Área da equipe) ficam dentro dele.

A escola mantém sozinha o que muda toda semana (slides do carrossel e notícias). O
que muda pouco (história, cursos, contatos) fica no código e é alterado pelo Ivo.

## Objetivos

- `/` abre o site da Zélia no visual do Modelo 4, também em versão de celular.
- Números, agenda e situação da Seleção vêm do LogView, sem digitação duplicada.
- Coordenação (papéis 1, 2 e 3) gerencia carrossel e notícias numa aba nova de Gestão.
- `/escola/:slug` usa o mesmo molde, para Barro ou outra escola no futuro.

## Fora do escopo

- Editar história, cursos e contatos pela interface (caminho B: ficam no código).
- Feed automático do Instagram, mapa interativo, pedido de declaração online.
- Site próprio para Barro agora: ela só ganha página quando tiver o arquivo de configuração.

## Anti-objetivos

- Expor qualquer dado individual de aluno ou candidato em rota pública.
- Aceitar HTML vindo do banco no site público (texto puro sempre).
- O site quebrar inteiro se o Supabase falhar: o conteúdo fixo continua aparecendo.

## Abordagens consideradas

| | O que é | Troca |
|---|---|---|
| A | Tudo editável em Gestão (slides, notícias, textos, cursos, contatos) | Maior autonomia; 2–3 entregas |
| **B (escolhida)** | Carrossel e notícias editáveis; textos institucionais no código | Rápido; o que muda sempre fica com a escola; ajuste de texto institucional passa pelo Ivo |
| C | Só dados do LogView automáticos; resto no código | 1 entrega; slides e notícias dependem de deploy |

Escolha do Ivo: B.

## Como funciona

### Rotas
- `/` → `SiteEscola` com a escola padrão (Zélia).
- `/escola/:slug` → `SiteEscola` com a configuração do slug; slug desconhecido → página "Site em construção" com links de Portal e Entrar.
- `/noticias` e `/noticias/:id` (e equivalentes sob `/escola/:slug`) → lista e leitura de notícias.
- Botões: "Portal do aluno" e "Sou aluno/responsável" → `/consultar-ocorrencias`; "Área da equipe" → `/login`.
- `Landing.jsx` atual é substituído. *Decisão minha:* o formulário público de avaliação do LogView sai da página inicial (continua dentro do app em Feedbacks).

### Conteúdo fixo (código)
`src/site/escolas/zelia.js`: `slug`, `escolaId`, nome, cidade, brasão, foto da fachada,
história, lista dos cursos (nome, descrição, ícone, cor), contatos, redes, horário de
atendimento e localização do mapa. Barro ganha `barro.js` quando for usar.

Contato da Zélia (já confirmado): Rua Professora Maria de Fátima Tavares Leite, S/N,
Bairro Eucaliptos, Milagres, CE, CEP 63250-000 · eepzeliafonseca@escola.ce.gov.br.
Faltam horário de atendimento e telefone da secretaria.

### Conteúdo da escola (banco)
- **`site_destaques`** (carrossel): `escola_id`, `chapeu` (≤80), `titulo` (3–80), `texto` (≤220), `botao_rotulo` (≤30), `botao_link`, `imagem_path`, `tema` (`verde` | `dourado` | `escuro`), `ordem`, `publicado`, `inicio_em`, `fim_em`, `created_by`, datas. `botao_link` só aceita `#ancora`, `/rota-interna` ou `https://` (check no banco).
- **`site_noticias`**: `escola_id`, `titulo` (3–140), `resumo` (≤300), `corpo` (texto puro ≤10.000; parágrafos separados por linha em branco), `categoria` (`aviso` | `noticia` | `evento` | `olimpiada` | `projeto`), `imagem_path`, `destaque`, `publicado`, `publicado_em`, `autor_nome`, `created_by`, datas.
- RLS nas duas: leitura e escrita só por `private.can_manage_school(escola_id)`; anon não lê a tabela.
- **Bucket `site-escola`** público para leitura; envio, troca e exclusão só em `<escola_id>/…` por quem gerencia a escola. Imagens reduzidas no navegador para no máximo 1920 px em WebP antes de subir (limite 5 MB).

### Seleção: edital e resultado público
- A escola cadastra os links no próprio módulo de Seleção, no processo: `edital_url` e
  `resultado_crede_url` (novas colunas em `selecao_processos`, só `https://`). O botão
  "Ler o edital" do site usa `edital_url`; sem link, o botão não aparece.
- A lista pública aparece em `/selecao` (e `/escola/:slug/selecao`) **somente quando há
  classificação publicada** pela escola no sistema de seleção (`selecao_classificacoes.publicada`),
  identificando a etapa (preliminar ou final) e a data. Se houver `resultado_crede_url`,
  o site mostra também "Resultado oficial da CREDE" com esse link.
- Campos públicos da lista: posição, nome, curso, modalidade, média final e situação
  (aprovado ou lista de espera), com busca por nome e filtro por curso. Nunca saem
  data de nascimento, escola de origem, notas por disciplina nem IDs.
- RPC `site_selecao_resultado(p_escola_id)` (anon) monta essa lista a partir do
  snapshot publicado mais recente, já sem os campos sensíveis.

### Dados públicos (uma chamada)
RPC `site_publico(p_escola_id uuid)` — security definer, liberada para anon, devolve JSON:
- `numeros`: contagem de alunos, turmas e professores (papel 4) da escola.
- `agenda`: próximos 6 itens de `calendario_letivo` a partir de hoje, só `data`, `tipo`, `nome`.
- `selecao`: processo mais recente da escola: `ano_letivo`, `status`, `inscricao_inicio`, `inscricao_fim`, `edital_numero`, vagas somadas por curso, e se há classificação preliminar/final publicada (com data). Nenhum dado de candidato.
- `destaques`: publicados e dentro da janela de datas, por `ordem`.
- `noticias`: 4 mais recentes publicadas (sem `corpo`).

RPC `site_noticia(p_escola_id, p_id)` e `site_noticias(p_escola_id, p_pagina)` para leitura e lista.

Se a RPC falhar, o site mostra o conteúdo fixo e esconde os blocos dinâmicos; o carrossel usa slides padrão montados a partir da configuração (escola, Seleção, Portal).

### Gestão → aba "Site da escola" (`/app/gestao/site`)
- **Carrossel**: lista com miniatura, ordem (subir/descer), publicar/ocultar, janela de datas; modal de edição com envio de foto e prévia do slide.
- **Notícias**: tabela (título, categoria, data, publicada); modal com título, categoria, resumo, texto, foto, destaque.
- Mesmo padrão de abas, tabela e janelas que as outras áreas de Gestão.

### Visual
Componentes em `src/site/` seguindo o Modelo 4: cabeçalho fixo, carrossel de tela
inteira (6 s, pausa, setas, bolinhas; parado para quem reduz animações), acesso rápido,
sobre a escola, cursos, notícias, agenda, Seleção em etapas, **contato** ("Fale com a
escola.": endereço, e-mail e secretaria com ícones, ao lado de um mapa do Google
incorporado com o botão "Como chegar", que abre a rota no app de mapas) e rodapé. Celular: carrossel
520 px, cartões em uma coluna, menu em gaveta. Animações de entrada só via CSS, com
`prefers-reduced-motion` respeitado. *Decisão minha:* o site é só tema claro (o
portal e o app seguem com tema escuro).

## Testes
- Banco (transação com rollback, como nas outras entregas): anon só alcança as RPCs; RPC não devolve nada pessoal; professor não grava; coordenador de outra escola não grava; links inválidos rejeitados; storage só aceita a pasta da própria escola.
- Banco: `site_selecao_resultado` vazia sem classificação publicada; com publicação, nenhum campo além dos seis públicos.
- Unidade: montagem dos slides padrão, validação de link, quebra de parágrafos.
- UI: carrossel (avançar, voltar, pausar, bolinha), página com RPC falhando, CRUD da aba de Gestão.

## Entregas
1. Banco (tabelas, bucket, RPCs, links do edital na Seleção) + site público com conteúdo fixo, contato e dados do LogView.
2. Aba "Site da escola" em Gestão (carrossel e notícias com foto).
3. Páginas de notícias, página pública do resultado da Seleção, versão de celular refinada e conteúdo real da escola.

## Pendências do Ivo
- Textos reais: história, descrição dos cursos, telefone e horário da secretaria, Instagram.

## Calls que fiz (confira)
- Formulário de avaliação do LogView sai da página inicial.
- Site só em tema claro.
- Slug da Zélia é `zelia`; escola padrão fixa no código.
- Notícias em texto puro (sem negrito/listas) para não abrir brecha de HTML.
- Cursos e vagas: nomes e descrições da configuração; vagas da Seleção mais recente.
- Média final entra na lista pública (é como as listas das EEEPs costumam sair); notas por disciplina não.
- Mapa via incorporação do Google Maps (sem chave de API).

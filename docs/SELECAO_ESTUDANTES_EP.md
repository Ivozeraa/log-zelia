# Módulo de Seleção de Estudantes (EP)

Gerencia o processo seletivo de ingresso na 1ª série da EEEP: inscrições progressivas, conferência de documentos, classificação auditável e publicação do resultado. Ele substitui a planilha `INSCRIÇÕES ES ENF2026`.

- Rota: `/app/selecao`. Acesso para Super Admin, Diretor, Coordenador e Secretaria.
- Recurso da plataforma: `selecao_ep`. Começa **desabilitado** em todas as escolas. Para ativar, vá em *Administração → Recursos*.

## Perfis e permissões

| Ação | Diretor / Coordenador | Secretaria (perfil 5) |
|---|---|---|
| Ver painel, inscrições, classificação e histórico | ✓ | ✓ |
| Cadastrar, editar e excluir inscrições; conferir documentos | ✓ | ✓ |
| Deferir, indeferir e registrar desistência | ✓ | ✓ |
| Salvar versões da classificação; exportar Excel e PDF | ✓ | ✓ |
| Criar e configurar o processo (cursos, vagas, cotas, documentos) | ✓ | — |
| Publicar resultado; excluir versões; excluir o processo | ✓ | — |

A Secretaria (`role_id = 5`, migration `20261130221354_add_secretaria_role.sql`) não recebe nenhuma permissão nova nos outros módulos: as funções `can_manage_school` e `horario_tem_acesso` continuam restritas aos perfis 1 a 3. No menu, ela vê só a Seleção de Estudantes, o Suporte e as Configurações. Ao entrar no sistema, vai direto para o módulo. As rotas de Advertências, Frequência e Horários ficam bloqueadas para ela.

Quem pode cadastrar uma conta de Secretaria:
- o **Super Admin**, em *Administração → Escolas* ou *Gestão*;
- o **Diretor** e o **Coordenador**, em *Gestão*, sempre na própria escola.

## Regras de classificação

| Regra | Origem |
|---|---|
| Média = soma das notas lançadas ÷ quantidade de notas lançadas (9 componentes × 6º–9º ano) | Edital, itens 7.1 e 7.3. Reproduz a planilha, que trocava o divisor à mão (ex.: `/32`). |
| A ordenação usa o valor exato (frações inteiras, sem erro de arredondamento). A tela mostra 4 casas decimais (configurável). | Decisão da equipe |
| Desempate: mais velho → maior média em Língua Portuguesa → maior média em Matemática | Edital, item 8 |
| Empate em todos os critérios: fica a ordem de inscrição, **sinalizada** para decisão da comissão | Edital, item 12.1 |
| Só concorrem inscrições **deferidas** com ao menos uma nota lançada | Separação entre documentação, inscrição e classificação |
| Preenchimento por curso: primeiro as cotas (PCD → Bairro Pública → Bairro Privada), depois Ampla Privada e por fim Ampla Pública | Decisão da equipe (“cotas primeiro”) |
| Cotista de Bairro não selecionado disputa a ampla da sua rede | Edital, item 7.2 |
| Cotista PCD não selecionado disputa a **Ampla Pública** (qualquer que seja a rede) | Decisão da equipe |
| Sobras: PCD → Ampla Pública; Bairro Pública → Ampla Pública; Bairro Privada → Ampla Privada; Ampla Privada → Ampla Pública | Edital, item 3.3, e decisão da equipe |
| Lista de espera em todas as modalidades | Decisão da equipe |
| Rede de origem informada pela equipe | Decisão da equipe (item 3.8) |

As modalidades, as vagas, a ordem de preenchimento e os destinos são configuráveis por processo (aba *Configuração*). A aba bloqueia configurações inválidas, por exemplo remanejar uma vaga para uma modalidade que já foi preenchida.

### Cadastro: modalidade sugerida pelo bairro

Quando o bairro informado está na lista de bairros da região, a cota de residência da rede do candidato já vem selecionada. Os bairros ficam em *Configuração → Bairros da região*, e a comparação ignora acentos e maiúsculas. Quando o bairro está fora da região, vem selecionada a ampla concorrência da rede. A equipe pode escolher outra modalidade, por exemplo PCD, e a escolha manual é mantida.

### Conversão de disciplinas do histórico (item 5.1 d)

Na etapa de notas, a opção *"O histórico tem disciplinas diferentes da BNCC"* permite lançar cada disciplina do histórico (Redação, Literatura Brasileira, Física, Química, Biologia, Geometria ou outra) e escolher em qual componente ela conta. Para os casos do edital, o componente já vem sugerido.

**Regra de combinação aplicada (precisa ser validada pela comissão):** em cada ano, a nota do componente é a média aritmética de todas as notas que contam para ele, arredondada para 2 casas decimais. Entram na média a nota do próprio componente (se houver) e as notas das disciplinas convertidas. Exemplo: Física 9 e Química 8 no 8º ano resultam em Ciências 8,5.

Quando não se sabe a correspondência de uma disciplina, use **"+ Nova disciplina"**: lance o nome e as notas e deixe *"Correlacionar depois"*. A inscrição pode ser salva assim, e essas notas não entram na média enquanto a correspondência estiver pendente. Depois de consultar a secretaria, faça a correlação no detalhe da inscrição; as notas e a classificação são recalculadas na hora.

As pendências aparecem em quatro lugares:
- na lista, com a etiqueta "Correlação pendente";
- no painel, com um alerta;
- no filtro *Notas: correlação pendente*;
- nos avisos que aparecem antes de deferir a inscrição.

As disciplinas originais ficam guardadas em `selecao_candidatos.notas_historico`, para auditoria e para reedição. A coluna `notas` guarda as notas finais usadas na classificação.

### PDF oficial do resultado

O PDF segue o modelo `RESULTADO-FINAL-SELECAO-ANA-ZELIA-2026.pdf`:
- **Em todas as páginas:** cabeçalho com o brasão e as linhas institucionais, e rodapé com o endereço.
- **Para cada curso:** texto de abertura e quadro-resumo (vagas, inscritos e selecionados por categoria).
- **Para cada categoria:** faixa na cor do curso, *CANDIDATOS CLASSIFICADOS* e *CANDIDATOS CLASSIFICÁVEIS - LISTA DE ESPERA*. A numeração da lista de espera continua a dos classificados. As colunas de candidato, média (5 casas) e data de nascimento são coloridas. Categoria sem inscritos mostra "SEM INSCRIÇÕES".
- **No final:** local, data por extenso e assinatura.
- **Versões não publicadas:** saem com a marca d'água "PRÉVIA — NÃO PUBLICADO".
- **Textos editáveis:** cabeçalho, rodapé, texto de abertura (aceita `**negrito**` e os campos automáticos `{escola}`, `{diretor}`, `{edital}`, `{resultado}`, `{cursos}` e `{ano}`), texto complementar e assinatura ficam em *Configuração → Documento do resultado (PDF)*.
- **Cores dos cursos:** Administração/Comércio em azul, Eletrotécnica em laranja, Enfermagem em verde, Informática/Inteligência Artificial em vinho.
- **Exportação:** a aba Classificação gera o PDF com todos os cursos ou só com o curso selecionado.

### Validação com a planilha

O teste `src/utils/selecao/__tests__/planilha.test.js` usa os 112 candidatos da planilha de Enfermagem 2026. Os dados estão **anonimizados**: códigos no lugar dos nomes e datas deslocadas. Os resultados:
- As **112 médias** são idênticas às da planilha.
- A ordem é idêntica em todas as abas, com exceção de **3 pares na Ampla Pública**. Nesses pares a planilha desempatou pela ordem de inscrição (`CONT.SE`/`CONCATENAR`), e o edital manda desempatar pela idade.
- O fixture é gerado por `scripts/selecao/extrair_fixture_planilha.py`.

## Banco de dados

Migrations:
- `supabase/migrations/20261130221327_create_selecao_estudantes_ep.sql`: cria o módulo;
- `supabase/migrations/20261130221354_add_secretaria_role.sql`: adiciona o perfil Secretaria e separa as permissões de *operar* e *gerir*;
- `supabase/migrations/20261130224359_add_notas_historico_selecao.sql`: adiciona a coluna `notas_historico`, com as disciplinas convertidas do histórico.

| Tabela | Conteúdo |
|---|---|
| `selecao_processos` | Raiz do contexto (`escola_id`), status, datas e `regras` (jsonb) |
| `selecao_cursos`, `selecao_modalidades`, `selecao_vagas` | Estrutura do edital |
| `selecao_documentos_tipos` | Documentos exigidos (podem valer só para algumas modalidades) |
| `selecao_candidatos` | Inscrições. As notas ficam em `notas` (jsonb `{LP: {"6": 8.5, …}}`) |
| `selecao_candidato_documentos` | Situação de cada documento: pendente, entregue, correção ou dispensado |
| `selecao_historico` | Trilha de auditoria gravada por triggers (diff campo a campo) |
| `selecao_classificacoes` | Versões congeladas da classificação, com a justificativa de cada posição |

Garantias no banco:
- **RLS** em todas as tabelas. Diretor e Coordenador acessam apenas a própria escola, o Super Admin global acessa todas, e o papel `anon` não tem acesso. Professores não enxergam nada.
- Chaves estrangeiras compostas impedem misturar dados de escolas ou processos diferentes.
- **Duplicidade:** o mesmo CPF no mesmo processo é bloqueado. O mesmo nome com a mesma data de nascimento também (o nome é normalizado sem acentos e sem diferença de maiúsculas). A tela também avisa quando encontra nomes parecidos.
- **Validações:**
  - notas entre 0 e 10, apenas anos do 6º ao 9º;
  - indeferimento e desistência exigem motivo;
  - documento marcado como "correção" exige observação.
- O número de inscrição é sequencial por processo.
- Os documentos pendentes são criados automaticamente ao cadastrar ou mudar a modalidade.
- **Classificações:** o conteúdo é imutável. A publicação exige ação explícita, registra o responsável e a data, e não pode ser desfeita. Versões publicadas não podem ser apagadas, e um processo com resultado publicado não pode ser excluído.
- **Nenhum arquivo é armazenado.** O módulo guarda apenas o checklist com a situação de cada documento.

RPC `selecao_criar_processo_padrao(...)`: cria um processo com a estrutura do Anexo I. São 4 cursos × (2 PCD, 10 Bairro Pública, 3 Bairro Privada, 24 Ampla Pública, 6 Ampla Privada) e os 4 documentos do item 5.1.

### Função `create-user` (Edge Function)

A versão que estava publicada criava usuários com **qualquer perfil, inclusive Super Admin, sem conferir quem fazia a chamada**. A nova versão (`supabase/functions/create-user/index.ts`) passa a exigir uma sessão válida e aplica as regras abaixo.

| Quem chama | O que pode criar |
|---|---|
| Super Admin | Qualquer perfil, em qualquer escola |
| Diretor | Perfis abaixo do seu (Coordenador, Professor e Secretaria), só na própria escola |
| Coordenador | Perfis abaixo do seu (Professor e Secretaria), só na própria escola |
| Demais perfis | Nada: a chamada é recusada |

### Aplicar

```bash
supabase db push            # ou aplicar o SQL da migration no painel do Supabase
```

Depois, habilite o recurso **Seleção de Estudantes** para a escola em *Administração → Recursos*.

## Frontend

| Arquivo | Papel |
|---|---|
| `src/pages/Selecao.jsx` | Página com seletor de processo e as abas Painel, Candidatos, Classificação e Configuração |
| `src/components/selecao/*` | Painel, lista, cadastro em 4 etapas, detalhe (dados, documentos, classificação, histórico), classificação e configuração |
| `src/hooks/useSelecao.js` | Carrega os dados e calcula documentação, médias e a prévia da classificação em tempo real |
| `src/services/selecaoService.js` | Acesso ao Supabase e tradução das mensagens de erro |
| `src/utils/selecao/` | Regras, motor de classificação, documentos, duplicidade, filtros e exportações (lógica pura e testável) |

Exportações:
- **Excel de inscrições:** aba geral mais uma aba por curso × modalidade, no layout da planilha (notas 6º–9º por componente, PONTOS e MÉD FINAL).
- **Excel e PDF do resultado:** classificados e classificáveis por modalidade, com as vagas remanejadas e o critério de cada posição.
- **PDF do relatório de inscrições:** respeita os filtros aplicados na lista.

## Testes

```bash
npm test                     # Vitest: motor, planilha, documentos, duplicidade, filtros, exportações e telas (jsdom)
PGHOST=localhost PGUSER=postgres npm run test:db   # RLS, isolamento entre escolas e regras do banco (Postgres local descartável)
```

`test:db` cria e apaga um banco `selecao_test`, com stubs mínimos do Supabase (`supabase/tests/selecao/00_supabase_stubs.sql`). **Nunca** aponte esse comando para o banco de produção.

## Pontos que dependem de validação da equipe

1. O desempate pela idade muda 3 posições em relação à planilha de 2026 (ver acima).
2. A ordem "cotas primeiro" faz com que um cotista bem colocado ocupe a vaga de cota, e não a da ampla.
3. A planilha de 2026 publicou 32 vagas na Ampla Pública de Enfermagem, mas o resultado final oficial de 2026 classificou 30. O sistema chega exatamente a 30 (24 do edital + 1 sobra de PCD + 5 sobras de Bairro Pública).
5. A regra de combinação da conversão de disciplinas (média de todas as notas que contam para o componente) precisa ser validada pela comissão.
4. Quando o empate persiste depois de todos os critérios, a decisão é da comissão. O sistema apenas sinaliza o caso.

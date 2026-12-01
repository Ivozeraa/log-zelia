# Automações removidas (dezembro/2026)

O repositório tinha **16 workflows do GitHub Actions disparados a cada `push`** com permissão de escrita. Eles alteravam arquivos de `src/` por substituição de texto, faziam commit e enviavam o resultado para o repositório. Também havia um script `prebuild`/`predev` (`scripts/fix-history-duplicates.cjs`) que reescrevia `src/pages/Occurrences.jsx` antes de cada build.

Problemas que isso causava:
- O código podia mudar sem revisão, a cada envio.
- Cada `push` gerava cerca de 17 execuções com falha.
- Ninguém sabia qual versão do código estava realmente no ar.

Antes da remoção, cada automação foi executada numa cópia descartável do repositório, a partir da `main` (commit `82a64d9`).

| Situação | Workflows |
|---|---|
| Já aplicados ou obsoletos (não alteram nada) | `apply-select-direction-fix`, `apply-suspension-report-actions`, `fix-history-duplicates`, `fix-mobile-suspension-input`, `refine-suspension-communication`, `simplify-curriculum-assignments(-v2)`, `apply-common-intersection`, `apply-users-pdf-fix-main`, `remove-block-curriculum-restriction`, script `prebuild` |
| **Nunca aplicados** (arquivo YAML inválido, ou o Actions nunca chegou a rodar) | ver lista abaixo |

## Alterações que nunca foram aplicadas

Nenhuma delas está no sistema hoje. Foram removidas sem aplicar, porque mudam regras de advertência e suspensão ou a interface e precisam de decisão humana. O conteúdo continua no histórico do git (commit anterior a esta remoção, `82a64d9`).

| Workflow | O que faria |
|---|---|
| `apply-history-fix` | Ajustaria o histórico disciplinar e o fluxo da 3ª suspensão (`Occurrences.jsx`, `Home.jsx`). |
| `fix-history-final` | Outra versão do ajuste do histórico disciplinar (`Occurrences.jsx`). |
| `fix-suspension-modal` / `final-discipline-source` | Reescreveriam boa parte do `SuspensionDecisionPopup.jsx` e partes de `Home.jsx` e `Occurrences.jsx` ("Apply discipline UX fixes"). As duas versões conflitam entre si. |
| `padronizar-comunicado-pdf-pdt` | Padronizaria o comunicado em PDF e exibiria o PDT. O script tinha erro e não rodava. |
| `style-assignment-selects` | Colocaria os campos Turmas e Matérias lado a lado no modal de atribuição de Horários (só layout). |

Se alguma dessas mudanças ainda for desejada, ela deve ser refeita como alteração normal de código, com revisão e testes.

## O que ficou no lugar

O workflow `ci.yml` roda lint, testes e build a cada pull request e a cada push na `main`. Ele não altera código.

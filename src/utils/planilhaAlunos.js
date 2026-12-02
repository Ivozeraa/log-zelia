// Leitura da planilha de importação de alunos.
//
// Formato simples: só "nome" e "matrícula"; a turma vem da janela de
// importação. Também aceita uma coluna "turma" (pelo nome) ou o formato antigo
// com turma_id/escola_id. Separador: ponto e vírgula (padrão do Excel em
// português), vírgula ou tabulação.

const sem = (texto = "") => String(texto)
  .normalize("NFD")
  .replace(/[̀-ͯ]/g, "")
  .trim()
  .toLowerCase();

const COLUNAS = {
  nome: ["nome", "aluno", "nome do aluno", "estudante", "nome completo"],
  matricula: ["matricula", "mat", "numero de matricula", "n matricula"],
  turma: ["turma", "nome da turma", "serie/turma"],
  turma_id: ["turma_id"],
  escola_id: ["escola_id"],
};

const identificarColuna = (cabecalho) => {
  const valor = sem(cabecalho).replace(/[º°.]/g, "").replace(/\s+/g, " ");
  return Object.keys(COLUNAS).find((chave) => COLUNAS[chave].includes(valor)) || null;
};

const separadorDe = (linha) => {
  const contagem = [";", "\t", ","].map((s) => [s, linha.split(s).length - 1]);
  contagem.sort((a, b) => b[1] - a[1]);
  return contagem[0][1] > 0 ? contagem[0][0] : ";";
};

const quebrarLinha = (linha, separador) => {
  // aceita campos entre aspas ("Silva, Ana")
  const campos = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < linha.length; i += 1) {
    const c = linha[i];
    if (c === '"') {
      if (aspas && linha[i + 1] === '"') { atual += '"'; i += 1; } else aspas = !aspas;
    } else if (c === separador && !aspas) {
      campos.push(atual.trim());
      atual = "";
    } else atual += c;
  }
  campos.push(atual.trim());
  return campos;
};

/**
 * @param {string} texto conteúdo do arquivo
 * @param {object} opcoes
 *   turmas: [{ id, nome, escola_id }] turmas que o usuário pode usar
 *   turmaPadrao: id da turma escolhida na janela (usada quando a linha não traz turma)
 *   matriculasExistentes: Set de matrículas já cadastradas
 * @returns {{ linhas: object[], erros: string[] }}
 */
export function lerPlanilhaAlunos(texto, { turmas = [], turmaPadrao = "", matriculasExistentes = new Set() } = {}) {
  const linhasTexto = String(texto || "").replace(/^\uFEFF/, "").replace(/\r/g, "").split("\n").filter((l) => l.trim() !== "");
  if (!linhasTexto.length) return { linhas: [], erros: ["O arquivo está vazio."] };

  const separador = separadorDe(linhasTexto[0]);
  const colunas = quebrarLinha(linhasTexto[0], separador).map(identificarColuna);
  const posicao = (chave) => colunas.indexOf(chave);
  if (posicao("nome") < 0 || posicao("matricula") < 0) {
    return { linhas: [], erros: ["A primeira linha precisa ter as colunas \"nome\" e \"matricula\". Baixe o modelo para conferir."] };
  }

  const turmaPorId = new Map(turmas.map((t) => [String(t.id), t]));
  const turmaPorNome = new Map(turmas.map((t) => [sem(t.nome), t]));
  const turmaEscolhida = turmaPorId.get(String(turmaPadrao)) || null;
  const temTurmaNoArquivo = posicao("turma") >= 0 || posicao("turma_id") >= 0;
  if (!temTurmaNoArquivo && !turmaEscolhida) {
    return { linhas: [], erros: ["Escolha a turma dos alunos antes de enviar o arquivo."] };
  }

  const linhas = [];
  const erros = [];
  const vistas = new Set();
  linhasTexto.slice(1).forEach((linhaTexto, indice) => {
    const numero = indice + 2;
    const valores = quebrarLinha(linhaTexto, separador);
    if (valores.every((v) => v === "")) return;
    const valor = (chave) => (posicao(chave) >= 0 ? valores[posicao(chave)] || "" : "");

    const nome = valor("nome").replace(/\s+/g, " ");
    const matricula = valor("matricula");
    if (!nome) { erros.push(`Linha ${numero}: falta o nome.`); return; }
    if (!matricula) { erros.push(`Linha ${numero}: falta a matrícula de ${nome}.`); return; }

    let turma = turmaEscolhida;
    if (valor("turma_id")) turma = turmaPorId.get(valor("turma_id")) || null;
    else if (valor("turma")) turma = turmaPorNome.get(sem(valor("turma"))) || null;
    if (!turma) { erros.push(`Linha ${numero}: turma "${valor("turma") || valor("turma_id")}" não encontrada.`); return; }

    if (vistas.has(matricula)) { erros.push(`Linha ${numero}: a matrícula ${matricula} aparece mais de uma vez no arquivo.`); return; }
    if (matriculasExistentes.has(matricula)) { erros.push(`Linha ${numero}: a matrícula ${matricula} já está cadastrada.`); return; }
    vistas.add(matricula);

    linhas.push({ nome, matricula, turma_id: turma.id, escola_id: valor("escola_id") || turma.escola_id });
  });

  if (!linhas.length && !erros.length) erros.push("Nenhum aluno encontrado no arquivo.");
  return { linhas, erros };
}

/** Modelo para o Excel: cabeçalho com ponto e vírgula e BOM para manter os acentos. */
export const modeloPlanilhaAlunos = () => "\uFEFFnome;matricula\nMaria Clara Souza;2026001\n";

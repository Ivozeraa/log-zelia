/**
 * Detecção de cadastros duplicados no mesmo processo.
 * O banco bloqueia CPF repetido e nome+nascimento idênticos; aqui avisamos
 * antes de salvar e também apontamos nomes muito parecidos.
 */

export function normalizarNome(nome) {
  return String(nome || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function somenteDigitos(valor) {
  return String(valor || "").replace(/\D/g, "");
}

export function cpfValido(cpf) {
  const d = somenteDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (base) => {
    let soma = 0;
    for (let i = 0; i < base; i += 1) soma += Number(d[i]) * (base + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

function distancia(a, b) {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    const cur = [i];
    for (let j = 1; j <= n; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/**
 * @returns {Array<{candidato, motivo: 'cpf'|'nome_nascimento'|'nome_parecido', bloqueante: boolean}>}
 */
export function encontrarDuplicados(novo, existentes) {
  const cpf = somenteDigitos(novo.cpf);
  const nome = normalizarNome(novo.nome);
  const nasc = String(novo.data_nascimento || "").slice(0, 10);
  const resultado = [];

  for (const c of existentes || []) {
    if (novo.id && c.id === novo.id) continue;
    const nomeC = normalizarNome(c.nome);
    if (cpf && cpf === somenteDigitos(c.cpf)) {
      resultado.push({ candidato: c, motivo: "cpf", bloqueante: true });
    } else if (nome && nasc && nome === nomeC && nasc === String(c.data_nascimento || "").slice(0, 10)) {
      resultado.push({ candidato: c, motivo: "nome_nascimento", bloqueante: true });
    } else if (nome.length >= 8) {
      const limite = Math.max(2, Math.floor(nome.length * 0.1));
      const mesmoNasc = nasc && nasc === String(c.data_nascimento || "").slice(0, 10);
      if ((mesmoNasc && distancia(nome, nomeC) <= limite) || nome === nomeC) {
        resultado.push({ candidato: c, motivo: "nome_parecido", bloqueante: false });
      }
    }
  }
  return resultado;
}

export const MOTIVOS_DUPLICIDADE = {
  cpf: "Mesmo CPF já cadastrado neste processo",
  nome_nascimento: "Mesmo nome e data de nascimento já cadastrados",
  nome_parecido: "Nome muito parecido já cadastrado — confira se não é a mesma pessoa",
};

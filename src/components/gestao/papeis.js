// Funções (cargos) dos usuários da equipe e as regras de quem gerencia quem.
export const PAPEIS = [
  { id: 1, rotulo: "Super Admin", plural: "Administração", tom: "violeta" },
  { id: 2, rotulo: "Diretor", plural: "Direção", tom: "verde" },
  { id: 3, rotulo: "Coordenador", plural: "Coordenação", tom: "verde" },
  { id: 4, rotulo: "Professor", plural: "Professores", tom: "azul" },
  { id: 5, rotulo: "Secretaria", plural: "Secretaria", tom: "ambar" },
];

export const PAPEL_PROFESSOR = 4;

export const papel = (roleId) => PAPEIS.find((p) => p.id === Number(roleId)) || { id: 0, rotulo: "—", plural: "—", tom: "cinza" };

export const ehAdminGeral = (usuario) => Number(usuario?.role_id) === 1;

/** Funções que quem está logado pode atribuir: abaixo da própria (o admin geral atribui todas). */
export const papeisAtribuiveis = (usuario) => PAPEIS.filter((p) => ehAdminGeral(usuario) || p.id > Number(usuario?.role_id));

/** Pode editar/excluir: nunca a si mesmo; o admin geral pode todos; os demais, só a própria escola e funções abaixo. */
export function podeGerenciar(usuario, alvo) {
  if (!alvo || !usuario || alvo.id === usuario.id) return false;
  if (ehAdminGeral(usuario)) return true;
  return alvo.escola_id === usuario.escola_id && Number(alvo.role_id) > Number(usuario.role_id);
}

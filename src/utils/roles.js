/** Perfis de acesso do LogZélia (tabela public.roles). */
export const ROLE = {
  SUPER_ADMIN: 1,
  DIRETOR: 2,
  COORDENADOR: 3,
  PROFESSOR: 4,
  SECRETARIA: 5,
};

export const ROLE_LABELS = {
  1: "Super Admin",
  2: "Diretor",
  3: "Coordenador",
  4: "Professor",
  5: "Secretaria",
};

/** Perfis vinculados a uma escola, na ordem exibida nos formulários. */
export const SCHOOL_ROLE_OPTIONS = [2, 3, 5, 4].map((id) => ({ id, label: ROLE_LABELS[id] }));

const roleOf = (user) => Number(user?.role_id);

/** Diretor, Coordenador, Secretaria (e Super Admin): acessam e operam a Seleção de Estudantes. */
export const podeOperarSelecao = (user) => [1, 2, 3, 5].includes(roleOf(user));

/** Diretor e Coordenador (e Super Admin): configuram o processo, publicam e excluem. */
export const podeGerirSelecao = (user) => [1, 2, 3].includes(roleOf(user));

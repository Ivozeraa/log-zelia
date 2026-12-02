// Cabeçalho da área de Gestão; as demais peças vêm de ui/Area.
import { FaKey, FaMobileAlt, FaUserGraduate, FaUsers } from "react-icons/fa";
import { CabecalhoArea } from "../ui/Area";

export { CampoBusca, ChipFiltro, Selo, Vazio } from "../ui/Area";

const ABAS_GESTAO = [
  { to: "/app/gestao", end: true, rotulo: "Equipe", icone: FaUsers },
  { to: "/app/gestao/alunos", rotulo: "Alunos", icone: FaUserGraduate },
  { to: "/app/gestao/portal-aluno", rotulo: "Portal do aluno", icone: FaMobileAlt },
  { to: "/app/gestao/senhas-alunos", rotulo: "Senhas dos alunos", icone: FaKey },
];

export function CabecalhoGestao({ subtitulo, acoes }) {
  return <CabecalhoArea titulo="Gestão" subtitulo={subtitulo} abas={ABAS_GESTAO} rotuloNavegacao="Seções da gestão" acoes={acoes} />;
}

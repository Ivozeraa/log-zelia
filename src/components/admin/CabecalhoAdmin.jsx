import { FaBuilding, FaBullhorn, FaComments, FaHistory, FaTools, FaUsersCog } from "react-icons/fa";
import { CabecalhoArea } from "../ui/Area";

const ABAS_ADMIN = [
  { to: "/app/admin", end: true, rotulo: "Escolas", icone: FaBuilding },
  { to: "/app/admin/usuarios", rotulo: "Usuários", icone: FaUsersCog },
  { to: "/app/admin/recursos", rotulo: "Recursos e planos", icone: FaTools },
  { to: "/app/avisos", rotulo: "Avisos", icone: FaBullhorn },
  { to: "/app/feedbacks", rotulo: "Feedbacks", icone: FaComments },
  { to: "/app/admin/auditoria", rotulo: "Auditoria", icone: FaHistory },
];

/** Cabeçalho da área de Administração da plataforma (só Super Admin). */
export function CabecalhoAdmin({ subtitulo, acoes }) {
  return <CabecalhoArea titulo="Administração" subtitulo={subtitulo} abas={ABAS_ADMIN} rotuloNavegacao="Seções da administração" acoes={acoes} />;
}

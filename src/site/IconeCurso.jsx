import { FaBolt, FaBrain, FaGraduationCap, FaPlus, FaStore } from "react-icons/fa";

const ICONES = { loja: FaStore, raio: FaBolt, cruz: FaPlus, ia: FaBrain };

/** Ícone do curso (config.cursos[].icone). */
export function IconeCurso({ curso, className }) {
  const Icone = ICONES[curso.icone] || FaGraduationCap;
  return <Icone aria-hidden="true" className={className} />;
}

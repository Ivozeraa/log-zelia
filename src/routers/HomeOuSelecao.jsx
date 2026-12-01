import { Navigate } from "react-router-dom";
import { FaUserGraduate } from "../components/ui/iconesIniciais";
import { useAuth } from "../hooks/useAuth";
import { useSchoolFeatures } from "../hooks/useSchoolFeatures";

/**
 * Página inicial do /app. A Secretaria trabalha apenas com a Seleção de Estudantes,
 * então é levada direto para o módulo; os demais perfis veem o Início normal.
 */
export function HomeOuSelecao({ children }) {
  const { user } = useAuth();
  const { hasFeature, loading } = useSchoolFeatures();

  if (Number(user?.role_id) !== 5) return children;
  if (loading) return <div role="status" aria-label="Carregando" className="min-h-[40vh] animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900" />;
  if (hasFeature("selecao_ep")) return <Navigate to="/app/selecao" replace />;

  return (
    <main className="mx-auto flex max-w-xl flex-col items-center gap-3 px-4 py-16 text-center">
      <FaUserGraduate className="text-4xl text-slate-400" />
      <h1 className="text-xl font-bold text-slate-900 dark:text-white">Olá{user?.nome ? `, ${user.nome.split(" ")[0]}` : ""}!</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        O módulo de Seleção de Estudantes ainda não está habilitado para a sua escola. Peça à direção ou ao administrador da plataforma para ativá-lo.
      </p>
    </main>
  );
}

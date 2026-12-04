import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import ProtectedRoute from "./routers/ProtectedRoute";
import FeatureRoute from "./routers/FeatureRoute";
import { Login } from "./pages/Login";
import { HomeOuSelecao } from "./routers/HomeOuSelecao";

const Layout = lazy(() => import("./Layout"));
// Container dos avisos: carregado logo após a primeira pintura, fora do pacote inicial.
const ToastProvider = lazy(() => import("./components/ui/ToastProvide").then((m) => ({ default: m.ToastProvider })));
const LegalAndFeedback = lazy(() => import("./components/ui/LegalAndFeedback").then((m) => ({ default: m.LegalAndFeedback })));
const AnnouncementPopup = lazy(() => import("./components/ui/AnnouncementPopup").then((m) => ({ default: m.AnnouncementPopup })));

const SiteEscola = lazy(() => import("./site/SiteEscola").then((module) => ({ default: module.SiteEscola })));
const PaginaNoticias = lazy(() => import("./site/PaginaNoticias").then((module) => ({ default: module.PaginaNoticias })));
const PaginaNoticia = lazy(() => import("./site/PaginaNoticia").then((module) => ({ default: module.PaginaNoticia })));
const PaginaCurso = lazy(() => import("./site/PaginaCurso").then((module) => ({ default: module.PaginaCurso })));
const PaginaSelecao = lazy(() => import("./site/PaginaSelecao").then((module) => ({ default: module.PaginaSelecao })));
const StudentOccurrenceLookup = lazy(() => import("./pages/StudentOccurrenceLookup").then((module) => ({ default: module.StudentOccurrenceLookup })));
const Home = lazy(() => import("./pages/Home").then((module) => ({ default: module.Home })));
const Occurrences = lazy(() => import("./pages/Occurrences").then((module) => ({ default: module.Occurrences })));
const Management = lazy(() => import("./pages/Management").then((module) => ({ default: module.Management })));
const StudentManagement = lazy(() => import("./pages/StudentManagement").then((module) => ({ default: module.StudentManagement })));
const StudentPasswordReset = lazy(() => import("./pages/StudentPasswordReset").then((module) => ({ default: module.StudentPasswordReset })));
const PortalAlunoGestao = lazy(() => import("./pages/PortalAlunoGestao").then((module) => ({ default: module.PortalAlunoGestao })));
const SiteEscolaGestao = lazy(() => import("./pages/SiteEscolaGestao").then((module) => ({ default: module.SiteEscolaGestao })));
const Settings = lazy(() => import("./pages/Settings").then((module) => ({ default: module.Settings })));
const EditProfile = lazy(() => import("./components/user/EditProfile").then((module) => ({ default: module.EditProfile })));
const Suporte = lazy(() => import("./pages/Suport").then((module) => ({ default: module.Suporte })));
const Horarios = lazy(() => import("./pages/Horarios").then((module) => ({ default: module.Horarios })));
const Frequencia = lazy(() => import("./pages/Frequencia").then((module) => ({ default: module.Frequencia })));
const FrequenciaManagement = lazy(() => import("./pages/FrequenciaManagement").then((module) => ({ default: module.FrequenciaManagement })));
const FrequenciaPonto = lazy(() => import("./pages/FrequenciaPonto").then((module) => ({ default: module.FrequenciaPonto })));
const FrequenciaBiometria = lazy(() => import("./pages/FrequenciaBiometria").then((module) => ({ default: module.FrequenciaBiometria })));
const FrequenciaRegistros = lazy(() => import("./pages/FrequenciaRegistros").then((module) => ({ default: module.FrequenciaRegistros })));
const Selecao = lazy(() => import("./pages/Selecao").then((module) => ({ default: module.Selecao })));
const AdminFeedbacks = lazy(() => import("./pages/AdminFeedbacks").then((module) => ({ default: module.AdminFeedbacks })));
const AdminAvisos = lazy(() => import("./pages/AdminAvisos").then((module) => ({ default: module.AdminAvisos })));
const Admin = lazy(() => import("./pages/Admin").then((module) => ({ default: module.Admin })));
const AdminEscolas = lazy(() => import("./pages/AdminEscolas").then((module) => ({ default: module.AdminEscolas })));
const AdminUsuarios = lazy(() => import("./pages/AdminUsuarios").then((module) => ({ default: module.AdminUsuarios })));
const AdminAuditoria = lazy(() => import("./pages/AdminAuditoria").then((module) => ({ default: module.AdminAuditoria })));
const AdminRecursos = lazy(() => import("./pages/AdminRecursos").then((module) => ({ default: module.AdminRecursos })));

// Perfis da rotina pedagógica (a Secretaria usa apenas a Seleção de Estudantes).
const EQUIPE_PEDAGOGICA = [1, 2, 3, 4];

function PublicPageFallback() {
  return <div className="min-h-screen bg-white dark:bg-slate-950"><div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8"><div className="h-10 w-36 animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800/80" /><div className="mt-16 h-12 w-full max-w-xl animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" /></div></div>;
}

function ProtectedAppRoutes() {
  return <ProtectedRoute><Suspense fallback={<PublicPageFallback />}><Layout /></Suspense></ProtectedRoute>;
}

function AppOverlays() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const showAnnouncements = !loading && Boolean(user?.id) && location.pathname.startsWith("/app");

  return (
    <>
      <Suspense fallback={null}><LegalAndFeedback /></Suspense>
      {showAnnouncements && <Suspense fallback={null}><AnnouncementPopup /></Suspense>}
      <Suspense fallback={null}><ToastProvider /></Suspense>
    </>
  );
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Suspense fallback={<PublicPageFallback />}><SiteEscola /></Suspense>} />
        <Route path="/escola/:slug" element={<Suspense fallback={<PublicPageFallback />}><SiteEscola /></Suspense>} />
        <Route path="/noticias" element={<Suspense fallback={<PublicPageFallback />}><PaginaNoticias /></Suspense>} />
        <Route path="/noticias/:id" element={<Suspense fallback={<PublicPageFallback />}><PaginaNoticia /></Suspense>} />
        <Route path="/cursos/:curso" element={<Suspense fallback={<PublicPageFallback />}><PaginaCurso /></Suspense>} />
        <Route path="/selecao" element={<Suspense fallback={<PublicPageFallback />}><PaginaSelecao /></Suspense>} />
        <Route path="/escola/:slug/noticias" element={<Suspense fallback={<PublicPageFallback />}><PaginaNoticias /></Suspense>} />
        <Route path="/escola/:slug/noticias/:id" element={<Suspense fallback={<PublicPageFallback />}><PaginaNoticia /></Suspense>} />
        <Route path="/escola/:slug/cursos/:curso" element={<Suspense fallback={<PublicPageFallback />}><PaginaCurso /></Suspense>} />
        <Route path="/escola/:slug/selecao" element={<Suspense fallback={<PublicPageFallback />}><PaginaSelecao /></Suspense>} />
        <Route path="/consultar-ocorrencias" element={<Suspense fallback={<PublicPageFallback />}><StudentOccurrenceLookup /></Suspense>} />
        <Route path="/login" element={<Login />} />
        <Route path="/app" element={<ProtectedAppRoutes />}>
          <Route index element={<HomeOuSelecao><Home /></HomeOuSelecao>} />
          <Route path="advertencias" element={<ProtectedRoute allowedRoles={EQUIPE_PEDAGOGICA}><FeatureRoute feature="ocorrencias"><Occurrences /></FeatureRoute></ProtectedRoute>} />
          <Route path="gestao" element={<ProtectedRoute allowedRoles={[1, 2, 3]}><Management /></ProtectedRoute>} />
          <Route path="gestao/alunos" element={<ProtectedRoute allowedRoles={[1, 2, 3]}><StudentManagement /></ProtectedRoute>} />
          <Route path="gestao/portal-aluno" element={<ProtectedRoute allowedRoles={[1, 2, 3]}><PortalAlunoGestao /></ProtectedRoute>} />
          <Route path="gestao/site" element={<ProtectedRoute allowedRoles={[1, 2, 3]}><SiteEscolaGestao /></ProtectedRoute>} />
          <Route path="gestao/senhas-alunos" element={<ProtectedRoute allowedRoles={[1, 2, 3]}><StudentPasswordReset /></ProtectedRoute>} />
          <Route path="admin" element={<ProtectedRoute allowedRoles={[1]}><Admin /></ProtectedRoute>} />
          <Route path="admin/escolas/:id" element={<ProtectedRoute allowedRoles={[1]}><AdminEscolas /></ProtectedRoute>} />
          <Route path="admin/usuarios" element={<ProtectedRoute allowedRoles={[1]}><AdminUsuarios /></ProtectedRoute>} />
          <Route path="admin/auditoria" element={<ProtectedRoute allowedRoles={[1]}><AdminAuditoria /></ProtectedRoute>} />
          <Route path="admin/recursos" element={<ProtectedRoute allowedRoles={[1]}><AdminRecursos /></ProtectedRoute>} />
          <Route path="feedbacks" element={<ProtectedRoute allowedRoles={[1]}><AdminFeedbacks /></ProtectedRoute>} />
          <Route path="avisos" element={<ProtectedRoute allowedRoles={[1]}><AdminAvisos /></ProtectedRoute>} />
          <Route path="configuracoes" element={<Settings />} />
          <Route path="horarios" element={<ProtectedRoute allowedRoles={EQUIPE_PEDAGOGICA}><FeatureRoute feature="horarios"><Horarios /></FeatureRoute></ProtectedRoute>} />
          <Route path="frequencia" element={<ProtectedRoute allowedRoles={EQUIPE_PEDAGOGICA}><FeatureRoute feature="frequencia"><Frequencia /></FeatureRoute></ProtectedRoute>} />
          <Route path="frequencia/ponto" element={<ProtectedRoute allowedRoles={[1, 2, 3]}><FeatureRoute feature="frequencia"><FrequenciaPonto /></FeatureRoute></ProtectedRoute>} />
          <Route path="frequencia/biometria" element={<ProtectedRoute allowedRoles={[1, 2, 3]}><FeatureRoute feature="frequencia"><FrequenciaBiometria /></FeatureRoute></ProtectedRoute>} />
          <Route path="frequencia/registros" element={<ProtectedRoute allowedRoles={EQUIPE_PEDAGOGICA}><FeatureRoute feature="frequencia"><FrequenciaRegistros /></FeatureRoute></ProtectedRoute>} />
          <Route path="selecao" element={<ProtectedRoute allowedRoles={[1, 2, 3, 5]}><FeatureRoute feature="selecao_ep"><Selecao /></FeatureRoute></ProtectedRoute>} />
          <Route path="gestao/frequencia" element={<ProtectedRoute allowedRoles={[1, 2, 3]}><FrequenciaManagement /></ProtectedRoute>} />
          <Route path="editar-perfil" element={<EditProfile />} />
          <Route path="suporte" element={<Suporte />} />
          <Route path="*" element={<h1 className="mt-20 text-center text-2xl">404 - Página Não Encontrada</h1>} />
        </Route>
        <Route path="/advertencias" element={<Navigate to="/app/advertencias" replace />} />
        <Route path="/gestao" element={<Navigate to="/app/gestao" replace />} />
        <Route path="/gestao/alunos" element={<Navigate to="/app/gestao/alunos" replace />} />
        <Route path="/gestao/senhas-alunos" element={<Navigate to="/app/gestao/senhas-alunos" replace />} />
        <Route path="/configuracoes" element={<Navigate to="/app/configuracoes" replace />} />
        <Route path="/horarios" element={<Navigate to="/app/horarios" replace />} />
        <Route path="/editar-perfil" element={<Navigate to="/app/editar-perfil" replace />} />
        <Route path="/suporte" element={<Navigate to="/app/suporte" replace />} />
        <Route path="/feedback" element={<Navigate to="/app/feedbacks" replace />} />
        <Route path="/avisos" element={<Navigate to="/app/avisos" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AppOverlays />
    </Router>
  );
}

export default App;

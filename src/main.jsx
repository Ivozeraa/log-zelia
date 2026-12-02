// Fontes servidas pelo próprio site (sem folha de estilo externa bloqueando a pintura).
import '@fontsource-variable/inter'
import '@fontsource-variable/montserrat'
import './index.css'
import './darkmode.css'
import './acessibilidade.css'
import App from './App.jsx'
import { AuthProvider } from "./contexts/AuthContext.jsx"
import { SchoolProvider } from "./contexts/SchoolContext.jsx"
import ReactDOM from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'

import { applyTheme } from './theme'
import { aplicarAcessibilidade } from './acessibilidade'

applyTheme()
aplicarAcessibilidade()

// Depois de uma nova publicação, quem estava com a versão anterior aberta
// pode pedir um arquivo que já não existe. Recarrega para buscar a versão
// atual, no máximo uma vez por minuto (evita ciclo se o problema for outro).
window.addEventListener("vite:preloadError", (event) => {
  const chave = "logzelia:ultima-recarga-versao";
  try {
    const ultima = Number(sessionStorage.getItem(chave) || 0);
    if (Date.now() - ultima < 60_000) return;
    sessionStorage.setItem(chave, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <AuthProvider>
    <SchoolProvider>
      <App />
    </SchoolProvider>
    <Analytics />
    <SpeedInsights />
  </AuthProvider>
)

// A biblioteca de avisos (react-toastify) é baixada só no primeiro aviso.
// Avisos disparados antes do container aparecer ficam na fila da própria
// biblioteca e são exibidos assim que ele monta.
let carregando = null;
const carregarToast = () => {
  carregando ??= import("react-toastify").then((m) => m.toast);
  return carregando;
};

const mostrar = (tipo) => (msg) => {
  carregarToast()
    .then((toast) => toast[tipo](msg))
    .catch((erro) => console.error("Não foi possível exibir o aviso:", msg, erro));
};

export const notify = {
  success: mostrar("success"),
  error: mostrar("error"),
  warning: mostrar("warning"),
  info: mostrar("info"),
};

import { supabase } from "./supabase";

export const PERIODO_OPTIONS = [
  { value: "", label: "Todos os períodos" },
  { value: "hoje", label: "Hoje" },
  { value: "semana", label: "Essa Semana" },
  { value: "mes", label: "Esse Mês" },
  { value: "ano", label: "Esse Ano" },
];

export const parseDataOcorrido = (data) => {
  if (!data) return null;
  const partes = String(data).split("T")[0].split("-");
  if (partes.length !== 3) {
    const fallback = new Date(data);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  const [ano, mes, dia] = partes.map(Number);
  return new Date(ano, mes - 1, dia);
};

export const formatData = (data) => {
  if (!data) return "—";
  const parsed = parseDataOcorrido(data);
  if (!parsed) return String(data);
  const dia = String(parsed.getDate()).padStart(2, "0");
  const mes = String(parsed.getMonth() + 1).padStart(2, "0");
  const ano = parsed.getFullYear();
  return `${dia}/${mes}/${ano}`;
};

export const formatDataComHora = (data) => {
  if (!data) return "—";
  try {
    const date = new Date(data);
    const dia = String(date.getDate()).padStart(2, "0");
    const mes = String(date.getMonth() + 1).padStart(2, "0");
    const ano = date.getFullYear();
    const hora = String(date.getHours()).padStart(2, "0");
    const minuto = String(date.getMinutes()).padStart(2, "0");
    const segundo = String(date.getSeconds()).padStart(2, "0");
    return `${dia}/${mes}/${ano} - ${hora}:${minuto}:${segundo}`;
  } catch {
    return data;
  }
};

export const dataDentroDoPeriodo = (data, periodo) => {
  if (!periodo) return true;
  const dataOcorrido = parseDataOcorrido(data);
  if (!dataOcorrido) return false;
  const hoje = new Date();
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  if (periodo === "hoje") return dataOcorrido.getTime() === inicioHoje.getTime();
  if (periodo === "semana") {
    const inicioSemana = new Date(inicioHoje);
    inicioSemana.setDate(inicioHoje.getDate() - inicioHoje.getDay());
    const fimSemana = new Date(inicioSemana);
    fimSemana.setDate(inicioSemana.getDate() + 6);
    return dataOcorrido >= inicioSemana && dataOcorrido <= fimSemana;
  }
  if (periodo === "mes") {
    return (
      dataOcorrido.getFullYear() === hoje.getFullYear() &&
      dataOcorrido.getMonth() === hoje.getMonth()
    );
  }
  if (periodo === "ano") return dataOcorrido.getFullYear() === hoje.getFullYear();
  return true;
};

export const contarSuspensoes = (ocorrenciasDoAluno) => {
  if (!ocorrenciasDoAluno || ocorrenciasDoAluno.length === 0) return 0;
  return ocorrenciasDoAluno.filter(
    (item) => item.categoria === "suspensao",
  ).length;
};

export const ordenarESinalizarSuspensoes = (lista) => {
  // A data em que o registro foi lançado é a referência correta para
  // determinar a ordem disciplinar. data_ocorrido pode ser retroativa
  // (ex.: registrar hoje uma ocorrência de 17/09), o que fazia o histórico
  // voltar a contar as ocorrências por data e exibir "2 ocorrências" mesmo
  // quando aquela já era uma ocorrência posterior.
  const chaveCronologica = (item) =>
    String(item?.data_aplicacao || item?.created_at || item?.id || "");

  const ascendente = [...lista].sort((a, b) =>
    chaveCronologica(a).localeCompare(chaveCronologica(b)),
  );

  // A ocorrência que atingiu o limite permanece no histórico comum.
  // A suspensão é um registro separado, ligado à ocorrência de origem,
  // e funciona como aviso da medida disciplinar aplicada.
  const historico = ascendente;

  // Numera as suspensões pela ordem em que foram efetivamente aplicadas,
  // e não pela data da ocorrência que as originou.
  const numeroSuspensaoPorId = new Map();
  let numeroSuspensao = 0;

  for (const item of historico) {
    if (item.categoria === "suspensao") {
      numeroSuspensao += 1;
      numeroSuspensaoPorId.set(String(item.id), numeroSuspensao);
    }
  }

  const resultado = historico.map((occ) => {
    if (occ.categoria !== "suspensao") {
      return { ...occ, suspensaoGerada: null };
    }

    const origem = occ.ocorrencia_origem_id
      ? ascendente.find((item) => String(item.id) === String(occ.ocorrencia_origem_id))
      : null;

    const chaveOrigem = origem ? chaveCronologica(origem) : null;

    // Conta somente ocorrências normais lançadas até a ocorrência que
    // efetivamente gerou a suspensão. Não usa data_ocorrido, pois ela pode
    // ser retroativa e distorcer o contador.
    const ocorrenciasAteOrigem = origem
      ? ascendente.filter(
          (item) =>
            item.categoria === "ocorrencia" &&
            chaveCronologica(item) <= chaveOrigem,
        ).length
      : null;

    const motivo = origem?.descricao || occ.descricao || "Não informado";
    const professor = origem?.professor_nome || occ.professor_nome || "Não informado";

    return {
      ...occ,
      descricao: origem
        ? `O aluno atingiu ${ocorrenciasAteOrigem || 0} ocorrências. Ocorrência que gerou a suspensão: ${motivo}.`
        : occ.descricao || "Suspensão registrada.",
      professor_nome: professor,
      suspensaoGerada: {
        numero: numeroSuspensaoPorId.get(String(occ.id)) || 1,
        origem: "aplicada",
      },
    };
  });

  // A interface continua mostrando os registros mais recentes primeiro.
  return resultado.sort((a, b) => {
    const dateCompare = chaveCronologica(b).localeCompare(chaveCronologica(a));
    if (dateCompare !== 0) return dateCompare;
    return String(b.data_ocorrido || "").localeCompare(String(a.data_ocorrido || ""));
  });
};

export const resolverEstiloStatus = (status) => {
  const st = (status || "normal").toLowerCase();
  if (st.includes("suspenso")) {
    return {
      badge: "inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800",
      bannerBg: "bg-amber-50 border-amber-200",
      bannerText: "text-amber-800",
      bannerIcon: "⚠️",
      bannerLabel: "Este aluno está atualmente suspenso",
      rowClass: "bg-amber-50",
    };
  }
  if (st.includes("expulso")) {
    return {
      badge: "inline-flex items-center rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800",
      bannerBg: "bg-red-50 border-red-200",
      bannerText: "text-red-800",
      bannerIcon: "🚫",
      bannerLabel: "Este aluno foi expulso",
      rowClass: "bg-red-50",
    };
  }
  return {
    badge: "inline-flex items-center rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700",
    bannerBg: null,
    bannerText: null,
    bannerIcon: null,
    bannerLabel: null,
    rowClass: "",
  };
};

export const criarNotificacaoSuspensao = async ({ alunoNome, escolaId, alunoId, dataInicio, dataFim }) => {
  const periodoTexto =
    dataInicio && dataFim
      ? ` (${formatData(dataInicio)} até ${formatData(dataFim)})`
      : "";
  const mensagem = `${alunoNome} foi suspenso${periodoTexto}.`;
  await supabase.from("notificacoes").insert({
    escola_id: escolaId,
    aluno_id: alunoId,
    aluno_nome: alunoNome,
    mensagem,
  });
};

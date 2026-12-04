// Gráficos do painel em arquivo próprio: o recharts (~100 kB gzip) só é baixado
// depois que o painel já está na tela.
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";

const CORES = { PCD: "#7c3aed", BAIRRO_PUB: "#0284c7", BAIRRO_PRIV: "#d97706", AMPLA_PRIV: "#ea580c", AMPLA_PUB: "#15803d" };
const CORES_EXTRA = ["#0f766e", "#be123c", "#4338ca", "#a16207"];

export function GraficoCursos({ dados, modalidades }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={dados} margin={{ left: -20, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="curso" tick={{ fontSize: 11 }} interval={0} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {modalidades.map((m, i) => <Bar key={m.codigo} dataKey={m.codigo} name={m.nome} stackId="a" fill={CORES[m.codigo] || CORES_EXTRA[i % CORES_EXTRA.length]} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GraficoPorDia({ dados }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={dados} margin={{ left: -20, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="dia" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
        <Tooltip />
        <Bar dataKey="total" name="Inscrições" fill="#15803d" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

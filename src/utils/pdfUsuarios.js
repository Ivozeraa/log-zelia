import { cabecalho, cabecalhoContinuacao, cartoes, carregarImagem, dataHoraAgora, estiloTabela, rodape, seloNaCelula, tituloSecao } from './pdf/tema'

const TOM_FUNCAO = {
  'super admin': 'violeta',
  diretor: 'verde',
  coordenador: 'azul',
  secretaria: 'ambar',
  professor: 'cinza',
}
const tomDaFuncao = (funcao) => {
  const f = String(funcao || '').toLowerCase()
  return Object.entries(TOM_FUNCAO).find(([chave]) => f.includes(chave))?.[1] || 'cinza'
}

/**
 * Relatório de usuários (Gestão). Carregado sob demanda: jsPDF só entra no
 * navegador quando alguém exporta.
 * rows: [nome, email, função, escola, 'Sim'|'Não', criado em]
 * imagens: { logo, faixa } em data URL (opcional; senão carrega as do sistema).
 */
export async function gerarPdfUsuarios(rows, { salvar = true, imagens } = {}) {
  const [{ jsPDF }, { default: autoTable }, logoUrl, faixaUrl] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    imagens ? null : import('../assets/images/logoEEEP.png').then((m) => m.default),
    imagens ? null : import('../assets/images/topo_mini.png').then((m) => m.default),
  ])
  const logo = imagens ? imagens.logo : await carregarImagem(logoUrl)
  const faixa = imagens ? imagens.faixa : await carregarImagem(faixaUrl)

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const escolas = [...new Set(rows.map((row) => String(row[3]).trim()).filter((nome) => nome && nome !== '—'))]
  const escolaNome = escolas.length === 1 ? escolas[0] : 'Todas as escolas'
  const titulo = 'Relatório de usuários'

  let y = cabecalho(doc, {
    rotulo: 'LogZélia · Gestão de usuários',
    titulo,
    subtitulo: escolaNome,
    logo,
    metas: [
      { rotulo: 'Emitido em', valor: dataHoraAgora() },
      { rotulo: 'Usuários', valor: String(rows.length) },
    ],
  })

  const contar = (trecho) => rows.filter((r) => String(r[2] || '').toLowerCase().includes(trecho)).length
  y = cartoes(doc, y, [
    { rotulo: 'Usuários', valor: rows.length },
    { rotulo: 'Direção e coordenação', valor: contar('diretor') + contar('coordenador'), tom: 'verde' },
    { rotulo: 'Professores', valor: contar('professor'), tom: 'azul' },
    { rotulo: 'Secretaria', valor: contar('secretaria'), tom: 'ambar' },
    { rotulo: 'Professores PDT', valor: rows.filter((r) => String(r[4]).toLowerCase() === 'sim').length, tom: 'violeta' },
  ])

  y = tituloSecao(doc, 'Usuários cadastrados', y + 1, { detalhe: `${rows.length} registro(s)` })

  const base = estiloTabela({ tamanho: 8, paginaSeguinte: () => cabecalhoContinuacao(doc, { titulo, subtitulo: escolaNome }) })
  // Com uma só escola, a coluna "Escola" repetiria o mesmo nome em todas as linhas.
  const comEscola = escolas.length > 1
  const colunas = comEscola ? ['Nome', 'E-mail', 'Função', 'Escola', 'PDT', 'Criado em'] : ['Nome', 'E-mail', 'Função', 'PDT', 'Criado em']
  const indice = (nome) => colunas.indexOf(nome)
  const cinza = [71, 85, 105]
  autoTable(doc, {
    ...base,
    startY: y + 1,
    head: [colunas],
    body: rows.map((r) => {
      const linha = [r[0] || '—', r[1] || '—', r[2] || '—', r[3] || '—', r[4] || 'Não', r[5] || '—']
      return comEscola ? linha : linha.filter((_, i) => i !== 3)
    }),
    columnStyles: comEscola
      ? { 0: { fontStyle: 'bold', cellWidth: 44 }, 1: { textColor: cinza, cellWidth: 52 }, 2: { cellWidth: 25, halign: 'center' }, 3: { textColor: cinza }, 4: { cellWidth: 14, halign: 'center' }, 5: { cellWidth: 19, halign: 'center', textColor: cinza } }
      : { 0: { fontStyle: 'bold', cellWidth: 56 }, 1: { textColor: cinza }, 2: { cellWidth: 30, halign: 'center' }, 3: { cellWidth: 16, halign: 'center' }, 4: { cellWidth: 22, halign: 'center', textColor: cinza } },
    didParseCell: (d) => {
      // as colunas com selo desenham o texto por conta própria
      if (d.section === 'body' && (d.column.index === indice('Função') || d.column.index === indice('PDT'))) d.cell.text = ['']
    },
    didDrawCell: (d) => {
      if (d.section !== 'body') return
      if (d.column.index === indice('Função')) seloNaCelula(doc, d.cell, String(d.cell.raw), tomDaFuncao(d.cell.raw))
      if (d.column.index === indice('PDT')) {
        const sim = String(d.cell.raw).toLowerCase() === 'sim'
        seloNaCelula(doc, d.cell, sim ? 'Sim' : 'Não', sim ? 'verde' : 'cinza')
      }
    },
  })

  rodape(doc, { texto: `LogZélia · ${escolaNome}`, faixa })
  const escolaArquivo = escolas.length === 1 ? escolas[0] : 'Todas as Escolas'
  const nomeArquivo = `Relatório de Usuários - ${escolaArquivo}.pdf`
  if (salvar) doc.save(nomeArquivo)
  return { doc, nomeArquivo }
}

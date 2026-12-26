'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/leitor.js'); require('../js/metricas.js');
const { leitor, metricas } = Panthera;

/* Monta um .zip sem compressão, suficiente para imitar os exports. */
function zip(arquivos) {
  const locais = [], centro = []; let pos = 0;
  for (const [nome, texto] of Object.entries(arquivos)) {
    const n = Buffer.from(nome), d = Buffer.from(texto), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt32LE(d.length, 18); l.writeUInt32LE(d.length, 22); l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    locais.push(l, n, d); centro.push(c, n); pos += 30 + n.length + d.length;
  }
  const c = Buffer.concat(centro), f = Buffer.alloc(22);
  f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(Object.keys(arquivos).length, 10); f.writeUInt32LE(c.length, 12); f.writeUInt32LE(pos, 16);
  return Buffer.concat([...locais, c, f]);
}
const coluna = (i) => String.fromCharCode(65 + i);
const folha = (linhas) => `<worksheet><sheetData>${linhas.map((l, y) => `<row r="${y + 1}">${l.map((v, x) => (v === '' ? `<c r="${coluna(x)}${y + 1}"/>` : `<c r="${coluna(x)}${y + 1}" t="inlineStr"><is><t>${v}</t></is></c>`)).join('')}</row>`).join('')}</sheetData></worksheet>`;
const planilha = (folhas, nome = 'AggregateAnalytics_Ana Teste_2026-01-01_2026-01-20.xlsx') => new File([zip(Object.fromEntries(folhas.map((f, i) => [`xl/worksheets/sheet${i + 1}.xml`, folha(f)])))], nome);
const url = 'https://www.linkedin.com/feed/update/urn:li:activity:1';
const PT = [
  [['Desempenho geral', '12/01/2026 - 14/01/2026'], ['Impressões', '600'], ['Usuários alcançados', '320']],
  [['Data', 'Impressões', 'Engajamentos'], ['12/01/2026', '100', '10'], ['13/01/2026', '200', '-2'], ['14/01/2026', '300', '4']],
  [['Máximo de 50'], ['URL', 'Data', 'Engajamentos', '', 'URL', 'Data', 'Impressões'], [url, '13/01/2026', '9', '', url, '13/01/2026', '150']],
  [['Total de seguidores em 14/01/2026', '1.050'], ['Data', 'Novos seguidores'], ['12/01/2026', '5'], ['13/01/2026', '3'], ['14/01/2026', '2']],
  [['Principais dados demográficos', 'Valor', 'Porcentagem'], ['Empresa', 'Pesquisa &amp; Cia', 'menos de 1%'], ['Tamanho da empresa', '2 a 10 funcionários', '5%'], ['Nível de experiência', 'Gerente', '3%'], ['Nível de experiência', 'Diretor', '2%'], ['Nível de experiência', 'Sênior', '30%'], ['Cargo', 'Analista', '3%']]
];

test('lê a planilha em português', async () => {
  const { estatisticas: e } = await leitor.lerArquivo(planilha(PT));
  assert.equal(e.nome, 'Ana Teste'); assert.equal(e.alcance, 320); assert.equal(e.totalSeguidores, 1050);
  assert.equal(e.diario[0].data.toISOString().slice(0, 10), '2026-01-12');
  assert.deepEqual(e.publico.empresa, [{ nome: 'Pesquisa & Cia', valor: 0, menosDeUm: true }]);
  assert.equal(e.publico.tamanho.length, 1); assert.equal(e.publicacoes[0].impressoes, 150); assert.equal(e.publicacoes[0].engajamentos, 9);
});

test('lê a planilha em inglês, com mês antes do dia', async () => {
  const { estatisticas: e } = await leitor.lerArquivo(planilha([
    [['Date', 'Impressions', 'Engagements'], ['1/12/2026', '100', '1'], ['1/13/2026', '50', '1']],
    [['Top Demographics', 'Value', 'Percentage'], ['Seniority', 'Manager', '0.12'], ['Company size', '2-10', '&lt; 1%']]]));
  assert.equal(e.diario[0].data.toISOString().slice(0, 10), '2026-01-12');
  assert.equal(e.publico.senioridade[0].valor, 12); assert.ok(e.publico.tamanho[0].menosDeUm);
});

test('calcula os números sem inflar', async () => {
  const d = await leitor.lerArquivo(planilha(PT)), m = metricas.calcular(d);
  assert.equal(m.numeros.impressoes, 600); assert.equal(m.numeros.engajamentos, 12); assert.equal(m.numeros.taxaEngajamento, 2);
  assert.equal(m.numeros.decisores, 5); assert.equal(m.series.acumulado.at(-1).valor, 10); assert.equal(m.numeros.embalo, undefined);
  assert.equal(metricas.curto(1999999), '1,9 mi'); assert.equal(metricas.curto(48399), '48,3 mil'); assert.equal(metricas.curto(999), '999');
});

test('lê candidaturas, conexões e convites do .zip da conta', async () => {
  const { conta } = await leitor.lerArquivo(new File([zip({
    'Jobs/Job Applications.csv': 'Application Date,Contact Email,Company Name,Job Title,Job Url\n"12/21/26, 5:31 PM",a@b.c,"Acme, Inc",Analista,x\n"1/5/26, 9:00 AM",a@b.c,Beta,"Analista ""Pleno""",y\n',
    'Connections.csv': 'Notes:\n"aviso, com vírgula"\n\nFirst Name,Last Name,URL,Connected On\nA,B,u,21 Dec 2026\n',
    'Invitations.csv': 'From,To,Sent At,Message,Direction\na,b,"12/20/26, 1:00 PM","oi\nlinha",OUTGOING\nc,a,"12/19/26, 1:00 PM",,INCOMING\n'
  })], 'dados.zip'));
  assert.equal(conta.candidaturas.length, 2); assert.equal(conta.candidaturas[0].empresa, 'Acme, Inc'); assert.equal(conta.candidaturas[1].cargo, 'Analista "Pleno"');
  assert.equal(conta.conexoes[0].data.toISOString().slice(0, 10), '2026-12-21');
  const { numeros } = metricas.calcular({ conta }); assert.equal(numeros.candidaturas, 2); assert.equal(numeros.convitesEnviados, 1);
});

test('aponta a etapa em que a busca trava', () => {
  const m = metricas.calcular({ funil: { candidaturas: 50, respostas: 2, entrevistas: 1 } });
  assert.equal(m.numeros.taxaResposta, 4); assert.match(m.dicas.at(-1).texto, /De 50 candidaturas, 2 viraram respostas/);
});

test('recusa arquivo errado com explicação', async () => {
  await assert.rejects(leitor.lerArquivo(new File(['nada'], 'foto.xlsx')), leitor.ErroDeLeitura);
  await assert.rejects(leitor.lerArquivo(planilha([[['oi']]], 'SinglePostAnalytics.xlsx')), /publicação só/);
});

test('o cartão mostra o total de seguidores, não a soma dos novos', async () => {
  const d = await leitor.lerArquivo(planilha(PT));
  assert.deepEqual(metricas.escolher('ano', metricas.calcular(d).numeros), ['impressoes', 'totalSeguidores', 'engajamentos', 'alcance']);
  d.estatisticas.totalSeguidores = 8;
  assert.doesNotMatch(metricas.calcular(d).resumo, /novos seguidores/);
});

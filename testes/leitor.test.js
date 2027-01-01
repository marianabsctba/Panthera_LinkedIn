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
  assert.deepEqual(e.publicos.geral.empresa, [{ nome: 'Pesquisa & Cia', valor: 0, menosDeUm: true }]);
  assert.equal(e.publicos.geral.tamanho.length, 1); assert.equal(e.publicacoes[0].impressoes, 150); assert.equal(e.publicacoes[0].engajamentos, 9);
});

test('lê a planilha em inglês, com mês antes do dia', async () => {
  const { estatisticas: e } = await leitor.lerArquivo(planilha([
    [['Date', 'Impressions', 'Engagements'], ['1/12/2026', '100', '1'], ['1/13/2026', '50', '1']],
    [['Top Demographics', 'Value', 'Percentage'], ['Seniority', 'Manager', '0.12'], ['Company size', '2-10', '&lt; 1%']]]));
  assert.equal(e.diario[0].data.toISOString().slice(0, 10), '2026-01-12');
  assert.equal(e.publicos.geral.senioridade[0].valor, 12); assert.ok(e.publicos.geral.tamanho[0].menosDeUm);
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

const comAbas = (folhas, abas) => new File([zip({
  ...Object.fromEntries(folhas.map((f, i) => [`xl/worksheets/sheet${i + 1}.xml`, folha(f)])),
  'xl/workbook.xml': `<workbook><sheets>${abas.map((a, i) => `<sheet name="${a}" r:id="rId${i + 9}" sheetId="${i + 1}"/>`).join('')}</sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `<Relationships>${abas.map((a, i) => `<Relationship Id="rId${i + 9}" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`
})], 'AggregateAnalytics_Ana_2026-01-01_2026-12-31.xlsx');
const demografia = (gerente, cidade, parte) => [['Top Demographics', 'Value', 'Percentage'], ['Seniority', 'Manager', gerente], ['Location', cidade, parte], ['Company', 'Itaú', '1%']];
const SEGUEM = demografia('9%', 'Salvador', '36%'), VEEM = demografia('4%', 'São Paulo', '22%');

test('não soma quem segue com quem vê, em qualquer ordem de abas', async () => {
  const casos = [
    [[PT[1], SEGUEM, VEEM], ['ENGAGEMENT', 'AUDIENCE DEMOGRAPHICS', 'CONTENT DEMOGRAPHICS']],
    [[PT[1], VEEM, SEGUEM], ['ENGAGEMENT', 'CONTENT DEMOGRAPHICS', 'AUDIENCE DEMOGRAPHICS']],
    [[PT[1], SEGUEM, VEEM], ['Engajamento', 'Dados demográficos do público', 'Dados demográficos do conteúdo']],
    [[PT[1], SEGUEM, VEEM], ['Engajamento', 'Aba 1', 'Aba 2']]
  ];
  for (const [folhas, abas] of casos) {
    const m = metricas.calcular(await leitor.lerArquivo(comAbas(folhas, abas)));
    assert.equal(m.numeros.decisoresSeguem, 9, abas.join()); assert.equal(m.numeros.decisoresVeem, 4); assert.equal(m.numeros.decisores, undefined);
    assert.equal(m.publicos.seguem.cidade[0].nome, 'Salvador'); assert.equal(m.publicos.veem.cidade[0].nome, 'São Paulo');
    assert.equal(m.publicos.veem.empresa.length, 1);
    assert.match(m.dicas.map((d) => d.texto).join(), /Quem vê seus posts se concentra em São Paulo/);
  }
});

const diarioDe = (dias, f) => Array.from({ length: dias }, (_, i) => { const data = new Date(Date.UTC(2026, 0, 1 + i)); return { data, impressoes: f(i, data), engajamentos: 1 }; });
const soDiario = (diario, publicacoes = []) => ({ estatisticas: { diario, seguidores: [], publicacoes, publicos: {} } });

test('o dia de postar vem da data do post, não do dia em que ele foi visto', () => {
  /* Publica na terça (bem) e na quinta (mal), mas é visto na quarta. */
  const diario = diarioDe(364, (i, d) => (d.getUTCDay() === 3 ? 900 : 100));
  const posts = [6, 13, 20, 27, 34, 41].flatMap((d) => [[d, 5000], [d + 2, 1000]]).map(([d, impressoes]) => ({ data: new Date(Date.UTC(2026, 0, d)), impressoes, engajamentos: 1 }));
  const m = metricas.calcular(soDiario(diario, posts));
  assert.equal(m.numeros.diaForte, 'quarta'); assert.equal(m.numeros.diaPostar, 'terça'); assert.equal(m.dicas[0].titulo, 'Publique na terça');
  const poucos = metricas.calcular(soDiario(diario, posts.slice(0, 9)));
  assert.equal(poucos.numeros.diaPostar, undefined); assert.equal(poucos.dicas[0].titulo, 'Você é mais visto na quarta');
});

test('embalo perto de zero é ritmo estável', () => {
  const titulo = (depois) => { const m = metricas.calcular(soDiario(diarioDe(180, (i) => (i < 90 ? 1000 : depois)))); return [m.dicas.find((d) => /embalo|estável|ritmo/i.test(d.titulo)).titulo, metricas.CATALOGO.embalo[1](m.numeros.embalo)]; };
  assert.deepEqual(titulo(1000), ['Ritmo estável', '0%']); assert.deepEqual(titulo(1030), ['Ritmo estável', '+3%']); assert.deepEqual(titulo(970), ['Ritmo estável', '−3%']);
  assert.equal(titulo(1200)[0], 'Aproveite o embalo'); assert.equal(titulo(800)[0], 'Retome o ritmo');
});

test('o total de seguidores só aparece no ano em que o arquivo termina', () => {
  const diario = diarioDe(10, () => 100).map((x, i) => ({ ...x, data: new Date(Date.UTC(2025, 11, 27 + i)) }));
  const d = soDiario(diario); d.estatisticas.totalSeguidores = 500;
  assert.equal(metricas.calcular(d, 2025).numeros.totalSeguidores, undefined); assert.doesNotMatch(metricas.calcular(d, 2025).resumo, /me seguem/);
  assert.equal(metricas.calcular(d, 2026).numeros.totalSeguidores, 500); assert.equal(metricas.calcular(d).numeros.totalSeguidores, 500);
});

test('a taxa de resposta não mistura períodos', () => {
  const candidaturas = Array.from({ length: 10 }, (_, i) => ({ data: new Date(Date.UTC(i < 8 ? 2025 : 2026, 0, 5 + i)), empresa: 'E' + i, cargo: 'x' }));
  const d = { ...soDiario(diarioDe(360, () => 100)), conta: { candidaturas }, funil: { respostas: 5 } };
  for (const p of ['tudo', 2026]) { const m = metricas.calcular(d, p); assert.equal(m.numeros.candidaturas, 2); assert.equal(m.numeros.taxaResposta, undefined); assert.equal(m.series.funil.length, 1); }
  assert.equal(metricas.calcular({ conta: { candidaturas }, funil: { respostas: 5 } }).numeros.taxaResposta, 50);
  assert.equal(metricas.calcular({ ...d, funil: { candidaturas: 20, respostas: 5 } }, 2026).numeros.taxaResposta, 25);
});

test('vários CSVs somam e o mesmo arquivo duas vezes não duplica', async () => {
  const csv = async (linhas) => (await leitor.lerArquivo(new File(['First Name,Last Name,Connected On\n' + linhas.join('\n')], 'Connections.csv'))).conta;
  const a = await csv(['A,B,21 Dec 2026', 'C,D,21 Dec 2026', 'C,D,21 Dec 2026']), b = await csv(['E,F,21 Dec 2026', 'A,B,21 Dec 2026']);
  assert.equal(a.conexoes.length, 3); assert.equal(leitor.juntarContas(a, b).conexoes.length, 4); assert.equal(leitor.juntarContas(a, a).conexoes.length, 3);
});

test('export curto: a sequência dos dias decide entre dia/mês e mês/dia', async () => {
  const dias = async (f) => (await leitor.lerArquivo(planilha([[['Date', 'Impressions', 'Engagements'], ...[2, 3, 4, 5, 6, 7, 8].map((d) => [f(d), '100', '1'])]]))).estatisticas.diario.map((x) => x.data.toISOString().slice(0, 10));
  const certo = [2, 3, 4, 5, 6, 7, 8].map((d) => '2027-01-0' + d);
  assert.deepEqual(await dias((d) => `1/${d}/2027`), certo); assert.deepEqual(await dias((d) => `0${d}/01/2027`), certo);
});

test('segue os títulos quando as colunas vêm em outra ordem', async () => {
  const { estatisticas: e } = await leitor.lerArquivo(planilha([
    [['Overall', '1/12/2026 - 1/13/2026'], ['Members reached', '77'], ['Impressions', '300']],
    [['Date', 'Engagements', 'Impressions'], ['1/12/2026', '1', '100'], ['1/13/2026', '2', '200']],
    [['Post URL', 'Post publish date', 'Impressions', 'Engagements'], [url, '1/12/2026', '150', '9']],
    [['Total followers on 1/13/2026: 5,086'], ['Date', 'New followers'], ['1/12/2026', '3'], ['1/13/2026', '4']]]));
  assert.deepEqual(e.diario.map((x) => [x.impressoes, x.engajamentos]), [[100, 1], [200, 2]]); assert.equal(e.alcance, 77); assert.equal(e.totalSeguidores, 5086);
  assert.deepEqual([e.publicacoes[0].impressoes, e.publicacoes[0].engajamentos], [150, 9]); assert.equal(e.seguidores.length, 2);
});

test('alcance zerado e lista de posts vazia contam como dado que faltou', async () => {
  const geral = (alcance) => [['Desempenho geral', '12/01/2026 - 14/01/2026'], ['Impressões', '600'], ['Usuários alcançados', alcance]];
  const incompleto = await leitor.lerArquivo(planilha([geral('0'), PT[1], PT[2].slice(0, 2), PT[3]])), e = incompleto.estatisticas;
  assert.equal(e.alcance, null); assert.deepEqual(e.faltam, ['a lista de posts', 'o número de pessoas alcançadas']);
  const m = metricas.calcular(incompleto); assert.equal(m.numeros.alcance, undefined); assert.ok(!metricas.escolher('ano', m.numeros).includes('alcance'));
  assert.deepEqual((await leitor.lerArquivo(planilha(PT))).estatisticas.faltam, []);
});

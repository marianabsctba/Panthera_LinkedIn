/* Lê os arquivos que o LinkedIn exporta. Tudo acontece no navegador, nada é enviado. */
(function (raiz) {
  'use strict';
  const P = raiz.Panthera = raiz.Panthera || {};

  class ErroDeLeitura extends Error {}

  const TAMANHO_MAXIMO = 80e6;

  async function abrirZip(buffer, interessa) {
    const v = new DataView(buffer);
    let fim = buffer.byteLength - 22;
    while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
    if (fim < 0) throw new ErroDeLeitura('Esse arquivo não parece ser do LinkedIn. Envie o .xlsx das estatísticas ou o .zip dos seus dados.');
    const total = v.getUint16(fim + 10, true);
    let p = v.getUint32(fim + 16, true);
    const saida = {};
    for (let i = 0; i < total; i++) {
      const metodo = v.getUint16(p + 10, true);
      const comprimido = v.getUint32(p + 20, true);
      const aberto = v.getUint32(p + 24, true);
      const tamNome = v.getUint16(p + 28, true);
      const inicio = v.getUint32(p + 42, true);
      const nome = new TextDecoder().decode(new Uint8Array(buffer, p + 46, tamNome));
      p += 46 + tamNome + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!interessa(nome)) continue;
      if (aberto > TAMANHO_MAXIMO) throw new ErroDeLeitura('O arquivo é grande demais para ser um export do LinkedIn.');
      const dados = inicio + 30 + v.getUint16(inicio + 26, true) + v.getUint16(inicio + 28, true);
      const bruto = new Uint8Array(buffer, dados, comprimido);
      saida[nome] = metodo === 0
        ? new TextDecoder().decode(bruto)
        : await new Response(new Blob([bruto]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    return saida;
  }

  const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const semEntidades = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (tudo, e) => {
    if (e[0] !== '#') return ENTIDADES[e] ?? tudo;
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
  });
  const textos = (xml) => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((m) => semEntidades(m[1])).join('');

  function lerPlanilhas(arquivos) {
    const compartilhados = [...(arquivos['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textos(m[1]));
    return Object.keys(arquivos).filter((n) => /worksheets\/sheet\d+\.xml$/.test(n)).map((n) =>
      [...arquivos[n].matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].map((linha) => {
        const celulas = [];
        let proxima = 0;
        for (const c of (linha[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
          const ref = /\br="([A-Z]+)\d+"/.exec(c[1]);
          const coluna = ref ? [...ref[1]].reduce((a, l) => a * 26 + l.charCodeAt(0) - 64, 0) - 1 : proxima;
          const corpo = c[2] || '';
          const valor = (/<v>([^<]*)<\/v>/.exec(corpo) || [])[1];
          celulas[coluna] = (/\bt="s"/.test(c[1]) ? compartilhados[+valor] : valor === undefined ? textos(corpo) : semEntidades(valor)) || '';
          proxima = coluna + 1;
        }
        return Array.from(celulas, (x) => (x || '').trim());
      }));
  }

  function lerCsv(texto) {
    const linhas = [];
    let linha = [], campo = '', aspas = false;
    texto = texto.replace(/^\uFEFF/, '');
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (aspas) {
        if (c !== '"') campo += c;
        else if (texto[i + 1] === '"') { campo += '"'; i++; }
        else aspas = false;
      } else if (c === '"') aspas = true;
      else if (c === ',') { linha.push(campo.trim()); campo = ''; }
      else if (c === '\n') { linha.push(campo.trim()); linhas.push(linha); linha = []; campo = ''; }
      else if (c !== '\r') campo += c;
    }
    if (campo || linha.length) { linha.push(campo.trim()); linhas.push(linha); }
    return linhas;
  }

  /* O LinkedIn registra dias negativos (curtidas removidas), por isso o sinal é aceito. */
  function numero(s) {
    s = String(s ?? '').replace(/[\s\u00a0\u202f']/g, '').replace(/^\u2212/, '-');
    if (/^-?\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
    return /^-?\d+(\.\d+)?$/.test(s) ? +s : null;
  }

  const DATA = /^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})\.?(?:,?\s.*)?$/;
  const DATA_EXCEL = /^4[3-9]\d{3}(\.\d+)?$/;
  const pareceData = (s) => DATA.test(s || '') || DATA_EXCEL.test(s || '');

  /* Descobre pela lista toda se o export usa dia/mês ou mês/dia. */
  function leitorDeDatas(lista, diaPrimeiroPorPadrao) {
    let diaPrimeiro = null;
    for (const s of lista) {
      const m = DATA.exec(s);
      if (!m || m[1].length > 2) continue;
      if (+m[1] > 12) { diaPrimeiro = true; break; }
      if (+m[2] > 12) { diaPrimeiro = false; break; }
    }
    if (diaPrimeiro === null) diaPrimeiro = diaPrimeiroPorPadrao;
    return (s) => {
      const m = DATA.exec(s);
      if (!m) {
        if (DATA_EXCEL.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5);
        const d = new Date(s + ' UTC');
        return isNaN(d) ? null : new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      }
      if (m[1].length > 2) return new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
      const ano = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      return new Date(diaPrimeiro ? Date.UTC(ano, m[2] - 1, +m[1]) : Date.UTC(ano, m[1] - 1, +m[2]));
    };
  }

  /* A ordem importa: "Tamanho da empresa" também contém "empresa". */
  const GRUPOS = [
    ['tamanho', /tamanho|size/i],
    ['senioridade', /experi[eê]ncia|senior/i],
    ['cargo', /cargo|job title/i],
    ['setor', /setor|industr/i],
    ['cidade', /localidade|localiza|location/i],
    ['empresa', /empresa|compan/i]
  ];

  function porcentagem(s) {
    if (/menos de|less than|</i.test(s)) return { valor: 0, menosDeUm: true };
    const m = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(s);
    if (m) return { valor: +m[1].replace(',', '.') };
    return /^0?\.\d+$|^1$/.test(s) ? { valor: +(s * 100).toFixed(1) } : null;
  }

  function lerEstatisticas(arquivos, nomeDoArquivo) {
    const r = { diario: [], seguidores: [], publicacoes: [], publico: {}, totalSeguidores: null, alcance: null, nome: '' };
    const datas = [];
    for (const linhas of lerPlanilhas(arquivos)) {
      const diarias = linhas.filter((l) => pareceData(l[0]) && numero(l[1]) !== null);
      if (diarias.length) {
        const comEngajamento = diarias.some((l) => numero(l[2]) !== null);
        for (const l of diarias) {
          datas.push(l[0]);
          if (comEngajamento) r.diario.push({ data: l[0], impressoes: numero(l[1]), engajamentos: numero(l[2]) || 0 });
          else r.seguidores.push({ data: l[0], novos: numero(l[1]) });
        }
        if (!comEngajamento && !pareceData(linhas[0][0])) r.totalSeguidores = numero(linhas[0][1]);
        continue;
      }
      const demografia = linhas.filter((l) => l[1] && porcentagem(l[2] || ''));
      if (demografia.length) {
        for (const l of demografia) {
          const grupo = GRUPOS.find(([, teste]) => teste.test(l[0]));
          if (grupo) (r.publico[grupo[0]] ||= []).push({ nome: l[1], ...porcentagem(l[2]) });
        }
        continue;
      }
      const porEndereco = new Map();
      for (const l of linhas) {
        for (const [c, campo] of [[0, 'engajamentos'], [4, 'impressoes']]) {
          if (!/^https:\/\/([\w-]+\.)?linkedin\.com\//i.test(l[c] || '') || !pareceData(l[c + 1])) continue;
          datas.push(l[c + 1]);
          const item = porEndereco.get(l[c]) || { endereco: l[c], data: l[c + 1], engajamentos: null, impressoes: null };
          item[campo] = numero(l[c + 2]);
          porEndereco.set(l[c], item);
        }
      }
      if (porEndereco.size) r.publicacoes = [...porEndereco.values()];
      else if (linhas.length <= 5 && /\d.*\s[-–]\s.*\d/.test((linhas[0] || [])[1] || '') && linhas[2]) r.alcance = numero(linhas[2][1]);
    }
    if (!r.diario.length && !r.seguidores.length) {
      throw new ErroDeLeitura(/^SinglePost/i.test(nomeDoArquivo)
        ? 'Esse é o export de uma publicação só. Abra as estatísticas gerais, escolha 365 dias e exporte de lá.'
        : 'Não achei os números diários nessa planilha. O nome do arquivo certo começa com AggregateAnalytics.');
    }
    const ler = leitorDeDatas(datas, true);
    for (const lista of [r.diario, r.seguidores, r.publicacoes]) {
      for (const item of lista) item.data = ler(item.data);
      lista.sort((a, b) => a.data - b.data);
    }
    const dono = /^AggregateAnalytics_(.+?)_\d{4}-/i.exec(nomeDoArquivo);
    r.nome = dono ? dono[1].replace(/_/g, ' ').trim() : '';
    return r;
  }

  /* Cada CSV é reconhecido pelas colunas, porque o nome do arquivo muda de conta para conta. */
  const CSVS = [
    { chave: 'candidaturas', exige: [/^application date$/i], campos: { data: /^application date$/i, empresa: /^company( name)?$/i, cargo: /^(job )?title$/i } },
    { chave: 'vagasSalvas', exige: [/^saved date$/i], campos: { data: /^saved date$/i, empresa: /^company( name)?$/i, cargo: /^(job )?title$/i } },
    { chave: 'conexoes', exige: [/^connected on$/i], campos: { data: /^connected on$/i } },
    { chave: 'convites', exige: [/^sent at$/i, /^direction$/i], campos: { data: /^sent at$/i, direcao: /^direction$/i } }
  ];

  function lerDadosDaConta(textosCsv) {
    const r = {};
    for (const texto of textosCsv) {
      const linhas = lerCsv(texto);
      for (const tipo of CSVS) {
        const topo = linhas.slice(0, 10).findIndex((l) => tipo.exige.every((t) => l.some((c) => t.test(c))));
        if (topo < 0) continue;
        const onde = Object.entries(tipo.campos).map(([campo, teste]) => [campo, linhas[topo].findIndex((c) => teste.test(c))]);
        const itens = linhas.slice(topo + 1).map((l) => Object.fromEntries(onde.map(([campo, i]) => [campo, l[i] || '']))).filter((x) => x.data);
        const ler = leitorDeDatas(itens.map((x) => x.data), false);
        const prontos = itens.map((x) => ({ ...x, data: ler(x.data) })).filter((x) => x.data);
        r[tipo.chave] = (r[tipo.chave] || []).concat(prontos);
        break;
      }
    }
    return r;
  }

  async function lerArquivo(arquivo) {
    if (arquivo.size > 1e9) throw new ErroDeLeitura('O arquivo é grande demais para abrir no navegador.');
    if (/\.csv$/i.test(arquivo.name)) {
      const conta = lerDadosDaConta([await arquivo.text()]);
      if (!Object.keys(conta).length) throw new ErroDeLeitura('Esse CSV não tem candidaturas, vagas salvas, conexões nem convites.');
      return { conta };
    }
    const partes = await abrirZip(await arquivo.arrayBuffer(), (n) =>
      /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(n) || /(application|saved.?job|connections|invitations|jobs)[^/]*\.csv$/i.test(n));
    if (Object.keys(partes).some((n) => n.startsWith('xl/'))) return { estatisticas: lerEstatisticas(partes, arquivo.name) };
    const conta = lerDadosDaConta(Object.values(partes));
    if (!Object.keys(conta).length) throw new ErroDeLeitura('Não achei candidaturas, vagas salvas, conexões nem convites nesse .zip.');
    return { conta };
  }

  P.leitor = { lerArquivo, lerCsv, lerDadosDaConta, numero, porcentagem, leitorDeDatas, ErroDeLeitura };
})(typeof globalThis !== 'undefined' ? globalThis : this);

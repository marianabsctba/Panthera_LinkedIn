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

  /* O nome de cada aba fica no workbook.xml e o arquivo dela, no .rels. */
  function nomesDasAbas(arquivos) {
    const atributo = (tag, nome) => semEntidades((new RegExp('\\s' + nome + '="([^"]*)"').exec(tag) || [])[1] || '');
    const destinos = new Map([...(arquivos['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b[^>]*>/g)].map(([t]) => [atributo(t, 'Id'), atributo(t, 'Target').replace(/^\/?(xl\/)?/, 'xl/')]));
    return new Map([...(arquivos['xl/workbook.xml'] || '').matchAll(/<sheet\b[^>]*>/g)].map(([t]) => [destinos.get(atributo(t, 'r:id')), atributo(t, 'name')]));
  }

  function lerPlanilhas(arquivos) {
    const nomes = nomesDasAbas(arquivos);
    const compartilhados = [...(arquivos['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textos(m[1]));
    return Object.keys(arquivos).filter((n) => /worksheets\/sheet\d+\.xml$/.test(n)).map((n) => ({ aba: nomes.get(n) || '', linhas:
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
      }) }));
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
    return /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(s) ? +s : null;
  }

  const DATA = /^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})\.?(?:,?\s.*)?$/;
  const DATA_EXCEL = /^4[3-9]\d{3}(\.\d+)?$/;
  const pareceData = (s) => DATA.test(s || '') || DATA_EXCEL.test(s || '');

  const montarData = (m, diaPrimeiro) => {
    const ano = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    return diaPrimeiro ? Date.UTC(ano, m[2] - 1, +m[1]) : Date.UTC(ano, m[1] - 1, +m[2]);
  };
  /* Os números diários vêm em dias seguidos: a leitura certa é a que forma essa sequência. */
  function diasSeguidos(diarias, diaPrimeiro) {
    const dias = diarias.map((s) => DATA.exec(s)).filter((m) => m && m[1].length <= 2).map((m) => montarData(m, diaPrimeiro));
    return dias.filter((d, i) => i && Math.abs(d - dias[i - 1]) === 864e5).length;
  }

  /* Descobre pela lista toda se o export usa dia/mês ou mês/dia. */
  function leitorDeDatas(lista, diaPrimeiroPorPadrao, diarias = []) {
    let diaPrimeiro = null;
    for (const s of lista) {
      const m = DATA.exec(s);
      if (!m || m[1].length > 2) continue;
      if (+m[1] > 12) { diaPrimeiro = true; break; }
      if (+m[2] > 12) { diaPrimeiro = false; break; }
    }
    if (diaPrimeiro === null) {
      const dia = diasSeguidos(diarias, true), mes = diasSeguidos(diarias, false);
      diaPrimeiro = dia === mes ? diaPrimeiroPorPadrao : dia > mes;
    }
    return (s) => {
      const m = DATA.exec(s);
      if (!m) {
        if (DATA_EXCEL.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5);
        const d = new Date(s + ' UTC');
        return isNaN(d) ? null : new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      }
      if (m[1].length > 2) return new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
      return new Date(montarData(m, diaPrimeiro));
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

  /* O export pode trazer duas abas demográficas: quem segue e quem vê os posts. Somar as duas infla tudo. */
  const PUBLICOS = [['seguem', /audi[eê]nc|seguidor|follower/i], ['veem', /conte[uú]do|content|publica[cç]|posts?\b|impress|visualiz|viewer/i]];
  function separarPublicos(abas) {
    const r = {}, tipos = abas.map(({ aba }) => PUBLICOS.find(([, teste]) => teste.test(aba))?.[0]);
    abas.forEach(({ grupos }, i) => {
      /* Com duas abas, a que não diz de quem é fica com o lado que sobrou; sem nenhum nome, vale a ordem do LinkedIn. */
      const outro = tipos[1 - i];
      const tipo = abas.length === 1 ? tipos[i] || 'geral' : tipos[i] || (outro ? (outro === 'veem' ? 'seguem' : 'veem') : ['seguem', 'veem'][i]);
      if (tipo && !r[tipo]) r[tipo] = grupos;
    });
    return r;
  }

  function porcentagem(s) {
    if (/menos de|less than|</i.test(s)) return { valor: 0, menosDeUm: true };
    const m = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(s);
    if (m) return { valor: +m[1].replace(',', '.') };
    return /^0?\.\d+$|^1$/.test(s) ? { valor: +(s * 100).toFixed(1) } : null;
  }

  /* As colunas são achadas pelo título. Sem título conhecido, vale a ordem de sempre do LinkedIn. */
  const COLUNAS = { impressoes: /impress/i, engajamentos: /engaja|engage|intera/i, novos: /seguidor|follower/i, url: /\burl\b|\blink\b/i, data: /\bdat[ae]\b/i };
  function colunasDoDia(titulos, diarias) {
    const c = Object.fromEntries(['impressoes', 'engajamentos', 'novos'].map((k) => [k, titulos.findIndex((t, i) => i > 0 && COLUNAS[k].test(t || ''))]));
    if (c.impressoes > 0 || c.novos > 0) return c;
    return diarias.some((l) => numero(l[2]) !== null) ? { impressoes: 1, engajamentos: 2, novos: -1 } : { impressoes: -1, engajamentos: -1, novos: 1 };
  }
  /* A aba de posts traz uma ou mais tabelas lado a lado, cada uma começando no endereço do post. */
  function tabelasDePosts(linhas) {
    const titulos = linhas.find((l) => l.some((t) => COLUNAS.url.test(t || ''))) || [], tabelas = [];
    titulos.forEach((t, i) => {
      if (COLUNAS.url.test(t || '')) return tabelas.push({ url: i, data: -1 });
      const atual = tabelas[tabelas.length - 1], campo = atual && ['data', 'impressoes', 'engajamentos'].find((k) => COLUNAS[k].test(t || ''));
      if (campo) atual[campo] = i;
    });
    const prontas = tabelas.filter((t) => t.data >= 0 && (t.impressoes || t.engajamentos));
    return prontas.length ? prontas : [{ url: 0, data: 1, engajamentos: 2 }, { url: 4, data: 5, impressoes: 6 }];
  }

  function lerEstatisticas(arquivos, nomeDoArquivo) {
    const r = { diario: [], seguidores: [], publicacoes: [], publicos: {}, totalSeguidores: null, alcance: null, nome: '' };
    const datas = [], demograficas = [];
    for (const { aba, linhas } of lerPlanilhas(arquivos)) {
      const diarias = linhas.filter((l) => pareceData(l[0]) && l.slice(1).some((x) => numero(x) !== null));
      if (diarias.length) {
        const c = colunasDoDia(linhas[linhas.indexOf(diarias[0]) - 1] || [], diarias);
        for (const l of diarias) {
          datas.push(l[0]);
          if (c.impressoes > 0) r.diario.push({ data: l[0], impressoes: numero(l[c.impressoes]) || 0, engajamentos: numero(l[c.engajamentos]) || 0 });
          if (c.novos > 0) r.seguidores.push({ data: l[0], novos: numero(l[c.novos]) || 0 });
        }
        /* O total vem na célula ao lado do título ou no fim dele, depois dos dois-pontos. */
        if (c.novos > 0 && !pareceData(linhas[0][0])) r.totalSeguidores = numero(linhas[0][1]) ?? numero((/:\s*([\d.,\s]+)$/.exec(linhas[0][0]) || [])[1]);
        continue;
      }
      const demografia = linhas.filter((l) => l[1] && porcentagem(l[2] || ''));
      if (demografia.length) {
        const grupos = {};
        for (const l of demografia) {
          const grupo = GRUPOS.find(([, teste]) => teste.test(l[0]));
          if (grupo) (grupos[grupo[0]] ||= []).push({ nome: l[1], ...porcentagem(l[2]) });
        }
        demograficas.push({ aba, grupos });
        continue;
      }
      const porEndereco = new Map(), tabelas = tabelasDePosts(linhas);
      for (const l of linhas) {
        for (const t of tabelas) {
          if (!/^https:\/\/([\w-]+\.)?linkedin\.com\//i.test(l[t.url] || '') || !pareceData(l[t.data])) continue;
          datas.push(l[t.data]);
          const item = porEndereco.get(l[t.url]) || { endereco: l[t.url], data: l[t.data], engajamentos: null, impressoes: null };
          for (const campo of ['engajamentos', 'impressoes']) if (t[campo]) item[campo] = numero(l[t[campo]]);
          porEndereco.set(l[t.url], item);
        }
      }
      if (porEndereco.size) r.publicacoes = [...porEndereco.values()];
      else if (linhas.length <= 5 && /\d.*\s[-–]\s.*\d/.test((linhas[0] || [])[1] || '') ) r.alcance = numero((linhas.find((l) => /alcan[cç]|reach/i.test(l[0] || '')) || linhas[2] || [])[1]);
    }
    if (!r.diario.length && !r.seguidores.length) {
      throw new ErroDeLeitura(/^SinglePost/i.test(nomeDoArquivo)
        ? 'Esse é o export de uma publicação só. Abra as estatísticas gerais, escolha 365 dias e exporte de lá.'
        : 'Não achei os números diários nessa planilha. O nome do arquivo certo começa com AggregateAnalytics.');
    }
    /* Em algumas contas o export de 365 dias vem sem posts e com alcance 0, mesmo com impressões. Zero aqui é falta de dado. */
    const teveImpressoes = r.diario.some((x) => x.impressoes > 0);
    if (r.alcance === 0 && teveImpressoes) r.alcance = null;
    r.faltam = teveImpressoes ? [!r.publicacoes.length && 'a lista de posts', r.alcance === null && 'o número de pessoas alcançadas'].filter(Boolean) : [];
    r.publicos = separarPublicos(demograficas);
    const ler = leitorDeDatas(datas, true, (r.diario.length ? r.diario : r.seguidores).map((x) => x.data));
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

  /* Junta listas de arquivos diferentes sem contar duas vezes a linha que aparece nos dois. Linhas iguais no mesmo arquivo continuam valendo. */
  function juntarContas(a, b) {
    const r = { ...a };
    for (const [chave, novos] of Object.entries(b)) {
      const sobram = new Map();
      for (const x of a[chave] || []) sobram.set(x.linha, (sobram.get(x.linha) || 0) + 1);
      r[chave] = (a[chave] || []).concat(novos.filter((x) => { const n = sobram.get(x.linha) || 0; if (n) sobram.set(x.linha, n - 1); return !n; }));
    }
    return r;
  }

  function lerDadosDaConta(textosCsv) {
    let r = {};
    for (const texto of textosCsv) {
      const linhas = lerCsv(texto);
      for (const tipo of CSVS) {
        const topo = linhas.slice(0, 10).findIndex((l) => tipo.exige.every((t) => l.some((c) => t.test(c))));
        if (topo < 0) continue;
        const onde = Object.entries(tipo.campos).map(([campo, teste]) => [campo, linhas[topo].findIndex((c) => teste.test(c))]);
        const itens = linhas.slice(topo + 1).map((l) => ({ linha: l.join('\n'), ...Object.fromEntries(onde.map(([campo, i]) => [campo, l[i] || ''])) })).filter((x) => x.data);
        const ler = leitorDeDatas(itens.map((x) => x.data), false);
        const prontos = itens.map((x) => ({ ...x, data: ler(x.data) })).filter((x) => x.data);
        r = juntarContas(r, { [tipo.chave]: prontos });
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
      /^xl\/(sharedStrings|workbook|worksheets\/sheet\d+)\.xml$|^xl\/_rels\/workbook\.xml\.rels$/.test(n) || /(application|saved.?job|connections|invitations|jobs)[^/]*\.csv$/i.test(n));
    if (Object.keys(partes).some((n) => n.startsWith('xl/'))) return { estatisticas: lerEstatisticas(partes, arquivo.name) };
    const conta = lerDadosDaConta(Object.values(partes));
    if (!Object.keys(conta).length) throw new ErroDeLeitura('Não achei candidaturas, vagas salvas, conexões nem convites nesse .zip.');
    return { conta };
  }

  P.leitor = { lerArquivo, lerCsv, lerDadosDaConta, juntarContas, numero, porcentagem, leitorDeDatas, ErroDeLeitura };
})(typeof globalThis !== 'undefined' ? globalThis : this);

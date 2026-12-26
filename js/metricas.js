/* Transforma os dados lidos em números, séries para os gráficos e dicas para a busca de emprego. */
(function (raiz) {
  'use strict';
  const P = raiz.Panthera = raiz.Panthera || {};

  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const DECISORES = /^(gerente|manager|diretor|director|vice|vp|dirigente|cxo|c-level|propriet|owner|parceiro|partner|s[oó]cio)/i;
  const RH = /recrut|recruit|talent|recursos humanos|human resources|staffing/i;

  const soma = (l, f) => l.reduce((a, x) => a + f(x), 0);
  const mediana = (l) => {
    if (!l.length) return 0;
    const o = [...l].sort((a, b) => a - b), meio = o.length >> 1;
    return o.length % 2 ? o[meio] : (o[meio - 1] + o[meio]) / 2;
  };
  const no = (dia) => (/^(domingo|sábado)$/.test(dia) ? 'no ' : 'na ') + dia;
  const inteiro = (n) => Math.round(n).toLocaleString('pt-BR');
  const decimal = (n, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas });
  const dataCurta = (d) => d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });

  /* Corta em vez de arredondar para cima, para nunca mostrar mais do que a pessoa teve. */
  function curto(n) {
    const abs = Math.abs(n);
    const [divisor, sufixo] = abs >= 1e9 ? [1e9, ' bi'] : abs >= 1e6 ? [1e6, ' mi'] : abs >= 1e3 ? [1e3, ' mil'] : [1, ''];
    if (divisor === 1) return inteiro(n);
    const x = n / divisor;
    return (Math.abs(x) >= 100 ? Math.trunc(x) : Math.trunc(x * 10) / 10).toLocaleString('pt-BR') + sufixo;
  }

  const chaveMes = (d) => d.getUTCFullYear() * 12 + d.getUTCMonth();
  const nomeMes = (k) => MESES[((k % 12) + 12) % 12] + '/' + String(Math.floor(k / 12)).slice(2);

  function porMes(lista, valor) {
    const m = new Map();
    for (const x of lista) m.set(chaveMes(x.data), (m.get(chaveMes(x.data)) || 0) + valor(x));
    if (!m.size) return [];
    const chaves = [...m.keys()], saida = [];
    for (let k = Math.min(...chaves); k <= Math.max(...chaves); k++) saida.push({ nome: nomeMes(k), valor: m.get(k) || 0 });
    return saida;
  }

  function anos(est) {
    const c = {};
    for (const x of [...est.diario, ...est.seguidores]) c[x.data.getUTCFullYear()] = (c[x.data.getUTCFullYear()] || 0) + 1;
    return Object.keys(c).map(Number).sort((a, b) => c[b] - c[a]);
  }

  function calcular({ estatisticas: est, conta = {}, funil = {} }, periodo = 'tudo') {
    const cabe = (x) => periodo === 'tudo' || x.data.getUTCFullYear() === +periodo;
    const n = {}, series = {}, publico = est?.publico || {};
    const diario = (est?.diario || []).filter(cabe), segs = (est?.seguidores || []).filter(cabe);
    const pubs = (est?.publicacoes || []).filter(cabe);
    const datas = [...diario, ...segs].map((x) => +x.data);
    const de = datas.length ? new Date(Math.min(...datas)) : null, ate = datas.length ? new Date(Math.max(...datas)) : null;

    if (diario.length) {
      n.impressoes = soma(diario, (x) => x.impressoes);
      n.engajamentos = soma(diario, (x) => x.engajamentos);
      if (n.impressoes > 0) n.taxaEngajamento = n.engajamentos / n.impressoes * 100;
      const pico = diario.reduce((a, x) => (x.impressoes > a.impressoes ? x : a));
      n.melhorDia = pico.impressoes;
      n.dataMelhorDia = pico.data;
      series.diario = diario.map((x, i) => {
        const janela = diario.slice(Math.max(0, i - 6), i + 1);
        return { data: x.data, impressoes: x.impressoes, engajamentos: x.engajamentos, media: soma(janela, (j) => j.impressoes) / janela.length };
      });
      series.impressoesMes = porMes(diario, (x) => x.impressoes);
      const eng = porMes(diario, (x) => x.engajamentos);
      series.taxaMes = series.impressoesMes.map((m, i) => ({ nome: m.nome, valor: m.valor > 0 ? Math.max(0, eng[i].valor / m.valor * 100) : 0 }));
      series.semana = [1, 2, 3, 4, 5, 6, 0].map((d) => {
        /* Mediana: um post que explodiu não pode decidir sozinho qual é o melhor dia. */
        return { nome: DIAS[d], valor: mediana(diario.filter((x) => x.data.getUTCDay() === d).map((x) => x.impressoes)) };
      });
      if (diario.length >= 28) n.diaForte = series.semana.reduce((a, x) => (x.valor > a.valor ? x : a)).nome;
      n.melhorMes = series.impressoesMes.reduce((a, x) => (x.valor > a.valor ? x : a)).nome;
      if (diario.length >= 180) {
        const agora = soma(diario.slice(-90), (x) => x.impressoes), antes = soma(diario.slice(-180, -90), (x) => x.impressoes);
        if (antes > 0) n.embalo = (agora / antes - 1) * 100;
      }
    }
    if (segs.length) {
      n.novosSeguidores = soma(segs, (x) => x.novos);
      series.seguidoresMes = porMes(segs, (x) => x.novos);
      if (n.impressoes > 0) n.conversao = n.novosSeguidores / n.impressoes * 1e4;
      /* O export não desconta quem deixou de seguir, então não dá para reconstruir o total de cada dia. */
      let acumulado = 0;
      series.acumulado = segs.map((x) => ({ data: x.data, valor: acumulado += x.novos }));
    }
    if (est?.totalSeguidores != null) n.totalSeguidores = est.totalSeguidores;
    /* Alcance é de pessoas únicas no período inteiro: não dá para recortar por ano. */
    const inteiroNoPeriodo = est && diario.length === est.diario.length;
    if (est?.alcance != null && inteiroNoPeriodo) n.alcance = est.alcance;
    const comImpressoes = pubs.filter((x) => x.impressoes !== null);
    if (comImpressoes.length) n.melhorPublicacao = Math.max(...comImpressoes.map((x) => x.impressoes));
    series.publicacoes = comImpressoes.sort((a, b) => b.impressoes - a.impressoes).slice(0, 10);

    if (publico.senioridade) n.decisores = soma(publico.senioridade.filter((x) => DECISORES.test(x.nome)), (x) => x.valor);
    const rh = [...(publico.cargo || [])].filter((x) => RH.test(x.nome));
    if (rh.length) n.rh = soma(rh, (x) => x.valor);

    for (const chave of ['candidaturas', 'vagasSalvas', 'conexoes', 'convites']) {
      if (!conta[chave]) continue;
      const lista = conta[chave].filter((x) => (periodo !== 'tudo' ? cabe(x) : !de || (x.data >= de && x.data <= ate)));
      if (chave === 'convites') n.convitesEnviados = lista.filter((x) => /out/i.test(x.direcao)).length;
      else n[chave] = lista.length;
      if (chave === 'candidaturas') {
        series.candidaturasMes = porMes(lista, () => 1);
        n.empresasDiferentes = new Set(lista.map((x) => x.empresa.toLowerCase()).filter(Boolean)).size;
        const cargos = new Map();
        for (const x of lista) if (x.cargo) cargos.set(x.cargo, (cargos.get(x.cargo) || 0) + 1);
        series.cargosCandidatados = [...cargos].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 8);
      }
      if (chave === 'conexoes') series.conexoesMes = porMes(lista, () => 1);
    }
    for (const c of ['candidaturas', 'respostas', 'entrevistas', 'propostas', 'visitas', 'buscas']) if (Number.isFinite(funil[c])) n[c] = funil[c];
    if (n.candidaturas > 0 && n.respostas != null) n.taxaResposta = n.respostas / n.candidaturas * 100;
    if (n.candidaturas > 0 && n.entrevistas != null) n.taxaEntrevista = n.entrevistas / n.candidaturas * 100;
    series.funil = [['Candidaturas', 'candidaturas'], ['Respostas', 'respostas'], ['Entrevistas', 'entrevistas'], ['Propostas', 'propostas']]
      .filter(([, c]) => n[c] != null).map(([nome, c]) => ({ nome, valor: n[c] }));

    const principalAno = est ? anos(est)[0] : new Date().getFullYear();
    const m = { numeros: n, series, publico, de, ate, ano: periodo === 'tudo' ? principalAno : +periodo, periodoTexto: de ? dataCurta(de) + ' a ' + dataCurta(ate) : '' };
    m.dicas = dicas(m);
    m.resumo = resumo(m);
    return m;
  }

  /* Só regras simples sobre os números da pessoa. Nada de comparar com "média do mercado" sem fonte. */
  function dicas({ numeros: n, series, publico }) {
    const d = [];
    if (n.diaForte) {
      const ordem = [...series.semana].sort((a, b) => b.valor - a.valor), fraco = ordem[ordem.length - 1];
      d.push({ titulo: 'Apareça ' + no(n.diaForte), texto: `É o dia com mais impressões: ${curto(ordem[0].valor)} em um dia típico, contra ${curto(fraco.valor)} ${no(fraco.nome)}. Teste nesse dia o post que conta que você busca vaga.` });
    }
    if (n.embalo != null) {
      d.push(n.embalo >= 0
        ? { titulo: 'Aproveite o embalo', texto: `Seus últimos 90 dias tiveram ${decimal(n.embalo, 0)}% mais impressões que os 90 anteriores. Seu nome está circulando: boa hora para falar com recrutadores.` }
        : { titulo: 'Retome o ritmo', texto: `Seus últimos 90 dias tiveram ${decimal(-n.embalo, 0)}% menos impressões que os 90 anteriores. Vale voltar aos temas de ${n.melhorMes}, seu mês mais forte.` });
    }
    if (n.decisores != null) d.push({ titulo: 'Quem decide já vê você', texto: `Pelo menos ${decimal(n.decisores)}% do seu público é gerente, diretor, dono ou executivo. Escreva também para essa pessoa: problema, o que você fez, resultado.` });
    const setor = publico.setor?.[0], cargo = publico.cargo?.[0];
    if (setor && cargo) d.push({ titulo: 'Fale a língua do seu público', texto: `O setor mais presente é ${setor.nome} (${setor.menosDeUm ? 'menos de 1' : decimal(setor.valor)}%) e o cargo é ${cargo.nome}. Se a vaga que você quer é de outra área, comente e publique mais sobre ela.` });
    const cidades = publico.cidade?.slice(0, 3).map((x) => x.nome.replace(/ e Região$/, ''));
    if (cidades?.length) d.push({ titulo: 'Onde procurar primeiro', texto: `Seu público se concentra em ${lista(cidades)}. Filtre vagas nesses lugares, ou remotas de empresas de lá.` });
    if (series.funil.length >= 2 && series.funil[0].valor > 0) {
      const etapas = series.funil.slice(1).map((x, i) => ({ de: series.funil[i], para: x })).filter((x) => x.de.valor > 0);
      const pior = etapas.reduce((a, x) => (x.para.valor / x.de.valor < a.para.valor / a.de.valor ? x : a));
      const conselho = { Respostas: 'Ajuste o currículo a cada vaga e prefira indicação.', Entrevistas: 'Responda rápido e leve um caso concreto para a primeira conversa.', Propostas: 'Treine a entrevista e peça retorno de cada não.' }[pior.para.nome];
      d.push({ titulo: 'Onde a busca trava', texto: `De ${inteiro(pior.de.valor)} ${pior.de.nome.toLowerCase()}, ${inteiro(pior.para.valor)} viraram ${pior.para.nome.toLowerCase()} (${decimal(pior.para.valor / pior.de.valor * 100)}%). ${conselho}` });
    }
    return d;
  }

  const lista = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0]);

  /* Texto pronto para o currículo ou para a seção "Sobre". */
  function resumo({ numeros: n, publico, periodoTexto }) {
    const p = [];
    if (n.impressoes) p.push(`${curto(n.impressoes)} de impressões`.replace(/^([\d.,]+( mil)?) de /, '$1 '));
    if (n.alcance) p.push(`${curto(n.alcance)} de pessoas alcançadas`.replace(/^([\d.,]+( mil)?) de /, '$1 '));
    /* Novos acima do total só confundem quem lê: nesse caso o texto cita apenas o total. */
    if (n.novosSeguidores && !(n.novosSeguidores > n.totalSeguidores)) p.push(`${curto(n.novosSeguidores)} novos seguidores`);
    if (!p.length) return '';
    let t = `No LinkedIn, entre ${periodoTexto.replace(' a ', ' e ')}, meu conteúdo teve ${lista(p)}.`.replace(/ (mi|bi) de /g, (_, s) => (s === 'mi' ? ' milhões de ' : ' bilhões de '));
    if (n.totalSeguidores) t += ` Hoje ${inteiro(n.totalSeguidores)} pessoas me seguem.`;
    if (publico.setor?.[0]?.valor) t += ` O setor mais presente no meu público é ${publico.setor[0].nome} (${decimal(publico.setor[0].valor)}%).`;
    return t;
  }

  const pct = (x) => decimal(x) + '%';
  const CATALOGO = {
    impressoes: ['Impressões', curto], novosSeguidores: ['Novos, sem descontar saídas', curto], engajamentos: ['Engajamentos', curto],
    alcance: ['Pessoas alcançadas', curto], totalSeguidores: ['Seguidores', curto], taxaEngajamento: ['Taxa de engajamento', (x) => decimal(x, 2) + '%'],
    melhorDia: ['Impressões no melhor dia', curto], melhorPublicacao: ['Impressões do melhor post', curto],
    diaForte: ['Dia em que mais apareço', (x) => x], melhorMes: ['Melhor mês', (x) => x],
    embalo: ['Impressões no trimestre', (x) => (x >= 0 ? '+' : '−') + decimal(Math.abs(x), 0) + '%'],
    conversao: ['Seguidores a cada 10 mil impressões', (x) => decimal(x)],
    decisores: ['Público que decide', (x) => pct(x)], rh: ['Público de RH', pct],
    candidaturas: ['Candidaturas', curto], empresasDiferentes: ['Empresas tentadas', curto], respostas: ['Respostas', curto],
    entrevistas: ['Entrevistas', curto], propostas: ['Propostas', curto], taxaResposta: ['Taxa de resposta', pct], taxaEntrevista: ['Viraram entrevista', pct],
    visitas: ['Visitas ao perfil', curto], buscas: ['Aparições em buscas', curto],
    vagasSalvas: ['Vagas salvas', curto], conexoes: ['Novas conexões', curto], convitesEnviados: ['Convites enviados', curto]
  };
  const PREFERIDOS = {
    ano: ['impressoes', 'totalSeguidores', 'engajamentos', 'alcance', 'novosSeguidores', 'melhorDia', 'taxaEngajamento', 'diaForte'],
    emprego: ['entrevistas', 'candidaturas', 'taxaResposta', 'buscas', 'visitas', 'totalSeguidores', 'alcance', 'decisores', 'embalo', 'diaForte', 'impressoes']
  };
  const escolher = (modelo, numeros) => PREFERIDOS[modelo].filter((c) => numeros[c] != null).slice(0, 4);

  /* Gráficos que podem entrar no GIF, só os que têm dado. */
  function graficosDoCartao({ series: s, publico: p }) {
    const g = {}, inclui = (chave, titulo, forma, dados, formato) => { if (dados?.length > 1 && dados.some((x) => x.valor > 0)) g[chave] = { titulo, forma, dados, formato }; };
    const semanas = [];
    (s.diario || []).forEach((d, i) => { (semanas[i / 7 | 0] ||= { valor: 0 }).valor += d.impressoes; });
    if ((s.diario || []).length % 7) semanas.pop();
    inclui('semanas', 'Impressões por semana', 'linha', semanas, curto);
    inclui('dias', 'Impressões em um dia típico', 'colunas', s.semana, curto);
    inclui('meses', 'Impressões por mês', 'colunas', s.impressoesMes, curto);
    inclui('taxa', 'Taxa de engajamento por mês', 'colunas', s.taxaMes, (x) => decimal(x, 2) + '%');
    inclui('seguidores', 'Novos seguidores por mês', 'colunas', s.seguidoresMes, curto);
    inclui('acumulado', 'Novos seguidores somados', 'linha', s.acumulado, curto);
    inclui('funil', 'Minha busca de emprego', 'deitadas', s.funil, inteiro);
    inclui('candidaturas', 'Candidaturas por mês', 'colunas', s.candidaturasMes, inteiro);
    for (const [k, titulo] of [['senioridade', 'Nível de quem me vê'], ['cargo', 'Cargos de quem me vê'], ['setor', 'Setores de quem me vê'], ['cidade', 'Cidades de quem me vê'], ['tamanho', 'Empresas, por tamanho']]) inclui(k, titulo, 'deitadas', (p[k] || []).filter((x) => x.valor > 0), pct);
    return g;
  }

  function exemplo() {
    let s = 7;
    const acaso = () => (s = s * 16807 % 2147483647) / 2147483647;
    const est = { diario: [], seguidores: [], publicacoes: [], totalSeguidores: 8420, alcance: 412000, nome: 'Sua pantera aqui', publico: {} };
    const inicio = Date.UTC(2026, 0, 1);
    for (let i = 0; i < 360; i++) {
      const data = new Date(inicio + i * 864e5), dia = data.getUTCDay();
      const x = (1500 + i * 9 + 900 * Math.sin(i / 23)) * [.5, 1, 1.35, 1.2, 1.1, .85, .45][dia] * (.6 + acaso()) * (acaso() > .96 ? 4 : 1);
      est.diario.push({ data, impressoes: Math.round(x), engajamentos: Math.round(x * (.015 + acaso() * .02)) });
      est.seguidores.push({ data, novos: Math.round(x / 260) });
    }
    for (let i = 0; i < 10; i++) est.publicacoes.push({ endereco: '', data: new Date(inicio + (20 + i * 33) * 864e5), impressoes: Math.round(42000 / (1 + i * .45)), engajamentos: Math.round(900 / (1 + i * .5)) });
    const g = (o) => Object.entries(o).map(([nome, valor]) => ({ nome, valor }));
    est.publico = {
      senioridade: g({ 'Sênior': 34, 'Iniciante': 29, 'Gerente': 11, 'Diretor': 5, 'Treinamento': 4, 'Proprietário': 2 }),
      cargo: g({ 'Analista de dados': 9, 'Desenvolvedor de software': 7, 'Recrutador': 4, 'Gerente de projetos': 3, 'Designer': 2 }),
      setor: g({ 'Tecnologia da informação': 31, 'Serviços financeiros': 12, 'Educação': 7, 'Recrutamento': 5, 'Saúde': 3 }),
      cidade: g({ 'São Paulo e Região': 24, 'Curitiba e Região': 9, 'Rio de Janeiro e Região': 7, 'Belo Horizonte e Região': 5, 'Recife e Região': 3 }),
      tamanho: g({ 'Mais de 10.001 funcionários': 21, '1.001 a 5.000 funcionários': 15, '51 a 200 funcionários': 12, '11 a 50 funcionários': 9 }),
      empresa: g({ 'Empresa Fictícia A': 2, 'Empresa Fictícia B': 1, 'Empresa Fictícia C': 1 })
    };
    return { estatisticas: est, conta: {}, funil: { candidaturas: 64, respostas: 18, entrevistas: 9, propostas: 2 } };
  }

  P.metricas = { calcular, anos, curto, inteiro, decimal, dataCurta, escolher, graficosDoCartao, exemplo, CATALOGO, MESES };
})(typeof globalThis !== 'undefined' ? globalThis : this);

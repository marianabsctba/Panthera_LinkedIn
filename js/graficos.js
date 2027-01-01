/* Gráficos do painel em SVG: uma série e uma cor por gráfico, dica ao passar o mouse e tabela com os valores. */
(function (raiz) {
  'use strict';
  const P = raiz.Panthera = raiz.Panthera || {};
  const { curto, inteiro, decimal, dataCurta, MESES, PUBLICOS } = P.metricas;
  const SVG = 'http://www.w3.org/2000/svg', COR = '#ff1fa8', MAIORES = 5;

  function el(nome, atributos = {}, ...filhos) {
    const e = document.createElementNS(SVG, nome);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    e.append(...filhos);
    return e;
  }
  const html = (nome, texto, classe) => { const e = document.createElement(nome); if (texto != null) e.textContent = texto; if (classe) e.className = classe; return e; };

  function mostrarDica(texto, x, y) {
    const d = document.getElementById('dica');
    d.textContent = texto; d.hidden = false;
    d.style.left = Math.max(8, Math.min(x + 14, innerWidth - d.offsetWidth - 8)) + 'px';
    d.style.top = (y - d.offsetHeight - 12 < 8 ? y + 18 : y - d.offsetHeight - 12) + 'px';
  }
  const esconderDica = () => { document.getElementById('dica').hidden = true; };
  function comDica(alvo, texto) {
    alvo.addEventListener('pointermove', (e) => mostrarDica(texto, e.clientX, e.clientY));
    alvo.addEventListener('pointerleave', esconderDica);
    return alvo;
  }

  function escala(teto) {
    const bruto = (teto || 1) / 3, base = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].find((x) => x * base >= bruto) * base, marcas = [];
    for (let i = 0; i === 0 || marcas[i - 1] < teto; i++) marcas.push(+(i * passo).toPrecision(12));
    return marcas;
  }
  /* Barra com ponta arredondada e base reta. */
  function formaDeBarra(x, y, l, a) {
    const r = Math.min(4, l / 2, a);
    return `M${x},${y + a}V${y + r}q0,${-r} ${r},${-r}H${x + l - r}q${r},0 ${r},${r}V${y + a}Z`;
  }
  const maior = (dados) => dados.reduce((a, x) => (x.valor > a.valor ? x : a), dados[0]);

  function grade(svg, marcas, y, esq, L, formato) {
    for (const m of marcas) {
      svg.append(el('line', { x1: esq, x2: L, y1: y(m), y2: y(m), stroke: '#2a2127' }));
      const t = el('text', { x: esq - 8, y: y(m) + 4, 'text-anchor': 'end' }); t.textContent = formato(m); svg.append(t);
    }
  }

  function colunas(L, { dados, formato, formatoEixo = formato }) {
    const A = 230, esq = 62, base = A - 26, marcas = escala(Math.max(...dados.map((d) => d.valor))), teto = marcas[marcas.length - 1];
    const y = (v) => base - (base - 12) * v / teto, passo = (L - esq) / dados.length, larg = Math.min(44, passo - Math.max(2, passo * .3)), pico = maior(dados);
    const svg = el('svg', { viewBox: `0 0 ${L} ${A}`, height: A }); grade(svg, marcas, y, esq, L, formatoEixo);
    const salto = Math.ceil(46 / passo);
    dados.forEach((d, i) => {
      const x = esq + passo * i + (passo - larg) / 2, h = Math.max(0, base - y(Math.max(0, d.valor)));
      if (h > 0) { const b = el('path', { d: formaDeBarra(x, base - h, larg, h), fill: d === pico ? COR : '#8c1f63', class: 'barra' }); b.style.animationDelay = i * 35 + 'ms'; svg.append(b); }
      if (i % salto === 0) { const t = el('text', { x: x + larg / 2, y: A - 6, 'text-anchor': 'middle' }); t.textContent = d.rotulo || d.nome; svg.append(t); }
      svg.append(comDica(el('rect', { x: esq + passo * i, y: 0, width: passo, height: base, fill: 'transparent' }), `${d.nome}\n${formato(d.valor)}`));
    });
    return svg;
  }

  function deitadas(L, { dados: todos, formato }) {
    const dados = todos.slice(0, MAIORES);
    const linha = 40, A = dados.length * linha, teto = Math.max(...dados.map((d) => d.valor)) || 1, svg = el('svg', { viewBox: `0 0 ${L} ${A}`, height: A });
    dados.forEach((d, i) => {
      const y = i * linha, nome = el('text', { x: 0, y: y + 15, class: 'forte' }), valor = el('text', { x: L, y: y + 15, 'text-anchor': 'end' });
      const cabe = Math.floor((L - 70) / 7.6); nome.textContent = d.nome.length > cabe ? d.nome.slice(0, cabe - 1).trimEnd() + '…' : d.nome; valor.textContent = formato(d.valor, d);
      const b = el('rect', { x: 0, y: y + 23, width: Math.max(2, L * d.valor / teto), height: 6, rx: 3, fill: COR, class: 'barra deitada' }); b.style.animationDelay = i * 45 + 'ms';
      svg.append(nome, valor, el('rect', { x: 0, y: y + 23, width: L, height: 6, rx: 3, fill: '#1d1519' }), b, comDica(el('rect', { x: 0, y, width: L, height: linha, fill: 'transparent' }), `${d.nome}\n${d.dica || formato(d.valor, d)}`));
    });
    return svg;
  }

  function linha(L, { dados, formato, formatoEixo = curto, area, dica }) {
    const A = 260, esq = 62, base = A - 26, marcas = escala(Math.max(...dados.map((d) => d.valor))), teto = marcas[marcas.length - 1];
    const x = (i) => esq + (L - esq - 6) * i / Math.max(1, dados.length - 1), y = (v) => base - (base - 12) * Math.max(0, v) / teto;
    const svg = el('svg', { viewBox: `0 0 ${L} ${A}`, height: A }); grade(svg, marcas, y, esq, L, formatoEixo);
    let ultimo = -99;
    dados.forEach((d, i) => {
      if (d.data.getUTCDate() !== 1 || x(i) - ultimo < 52 || x(i) > L - 16) return;
      ultimo = x(i); const t = el('text', { x: x(i), y: A - 6, 'text-anchor': 'middle' }); t.textContent = MESES[d.data.getUTCMonth()]; svg.append(t);
    });
    const d = dados.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.valor).toFixed(1)).join('');
    if (area) svg.append(el('path', { d: `${d}L${x(dados.length - 1)},${base}L${x(0)},${base}Z`, fill: COR, opacity: .1 }));
    svg.append(el('path', { d, fill: 'none', stroke: COR, 'stroke-width': 2, 'stroke-linejoin': 'round', pathLength: 1, class: 'traco' }));
    const guia = el('line', { y1: 12, y2: base, stroke: '#6b5a64', visibility: 'hidden' }), ponto = el('circle', { r: 5, fill: '#fff', stroke: '#070506', 'stroke-width': 2, visibility: 'hidden' });
    const alvo = el('rect', { x: esq, y: 0, width: L - esq, height: base, fill: 'transparent' });
    const ver = (v) => { guia.setAttribute('visibility', v); ponto.setAttribute('visibility', v); };
    alvo.addEventListener('pointermove', (e) => {
      const q = svg.getBoundingClientRect(), i = Math.max(0, Math.min(dados.length - 1, Math.round(((e.clientX - q.left) * L / q.width - esq) / (L - esq - 6) * (dados.length - 1)))), p = dados[i];
      guia.setAttribute('x1', x(i)); guia.setAttribute('x2', x(i)); ponto.setAttribute('cx', x(i)); ponto.setAttribute('cy', y(p.valor)); ver('visible');
      mostrarDica(dica ? dica(p) : `${dataCurta(p.data)}\n${formato(p.valor)}`, e.clientX, e.clientY);
    });
    alvo.addEventListener('pointerleave', () => { ver('hidden'); esconderDica(); });
    svg.append(guia, ponto, alvo);
    return svg;
  }

  /* Um quadradinho por dia, em cinco faixas com a mesma quantidade de dias. */
  function calendario(L, { dados, formato }) {
    const TONS = ['#24121c', '#5c1642', '#a81a78', '#ff1fa8', '#ffb3e0'], esq = 36, inicio = dados[0].data, folga = (inicio.getUTCDay() + 6) % 7, semanas = Math.ceil((dados.length + folga) / 7);
    const minimo = 11, q = Math.max(minimo, Math.min(20, (L - esq) / semanas)), larg = esq + q * semanas, A = q * 7 + 54, ordem = dados.map((d) => d.valor).sort((a, b) => a - b);
    const corte = [.2, .4, .6, .8].map((f) => ordem[Math.floor(f * ordem.length)]), svg = el('svg', { viewBox: `0 0 ${larg} ${A}`, width: larg, height: A });
    svg.style.width = larg + 'px';
    ['seg', '', 'qua', '', 'sex', '', 'dom'].forEach((n, i) => { const t = el('text', { x: 0, y: 20 + q * i + q * .75 }); t.textContent = n; svg.append(t); });
    let ultimo = -99;
    dados.forEach((d, i) => {
      const n = Math.round((d.data - inicio) / 864e5) + folga, x = esq + Math.floor(n / 7) * q, y = 20 + (n % 7) * q;
      if (d.data.getUTCDate() === 1 && x - ultimo > 34 && x < larg - 20) { ultimo = x; const t = el('text', { x, y: 10 }); t.textContent = MESES[d.data.getUTCMonth()]; svg.append(t); }
      svg.append(comDica(el('rect', { x, y, width: q - 2, height: q - 2, rx: 2.5, fill: TONS[corte.filter((c) => d.valor >= c).length] }), `${dataCurta(d.data)}\n${formato(d.valor)}`));
    });
    const menos = el('text', { x: esq, y: A - 4 }); menos.textContent = 'menos'; svg.append(menos);
    TONS.forEach((c, i) => svg.append(el('rect', { x: esq + 46 + i * 17, y: A - 15, width: 13, height: 13, rx: 2.5, fill: c })));
    const mais = el('text', { x: esq + 138, y: A - 4 }); mais.textContent = 'mais'; svg.append(mais);
    const rola = html('div', null, 'tabela'); rola.style.maxHeight = 'none'; rola.append(svg); return rola;
  }

  const FORMAS = { colunas, deitadas, linha, calendario };
  function tabela({ dados, formato }) {
    const d = html('details'), caixa = html('div', null, 'tabela'), t = html('table');
    d.append(html('summary', 'Ver tabela'), caixa); caixa.append(t);
    d.addEventListener('toggle', () => {
      if (!d.open || t.rows.length) return;
      for (const x of dados) { const l = t.insertRow(); l.insertCell().textContent = x.nome || dataCurta(x.data); l.insertCell().textContent = formato(x.valor, x); }
    });
    return d;
  }

  function lista({ numeros: n, series: s, publicos }) {
    const impressoes = (v) => inteiro(v) + ' impressões', pct = (v, x) => (x?.menosDeUm ? 'menos de 1%' : decimal(v) + '%'), g = [];
    if (s.diario) {
      g.push({ titulo: 'Impressões por dia', nota: 'média de 7 dias', forma: 'linha', largo: true, area: true, dados: s.diario.map((d) => ({ data: d.data, valor: d.media, dia: d.impressoes })), formato: (v) => inteiro(v), dica: (d) => `${dataCurta(d.data)}\n${impressoes(d.dia)} no dia\n${inteiro(d.valor)} na média de 7 dias` });
      g.push({ titulo: 'Seu ano, dia a dia', nota: 'impressões', forma: 'calendario', largo: true, dados: s.diario.map((d) => ({ data: d.data, valor: d.impressoes })), formato: impressoes });
      g.push({ titulo: 'Dia da semana em que você mais aparece', nota: 'impressões em um dia típico', forma: 'colunas', dados: s.semana.map((d) => ({ ...d, rotulo: d.nome.slice(0, 3) })), formato: inteiro, formatoEixo: curto });
      g.push({ titulo: 'Taxa de engajamento por mês', nota: 'engajamentos divididos por impressões', forma: 'colunas', dados: s.taxaMes, formato: (v) => decimal(v, 2) + '%', formatoEixo: (v) => decimal(v, 2) + '%' });
      g.push({ titulo: 'Impressões por mês', forma: 'colunas', dados: s.impressoesMes, formato: inteiro, formatoEixo: curto });
    }
    if (s.seguidoresMes?.length) g.push({ titulo: 'Novos seguidores por mês', forma: 'colunas', dados: s.seguidoresMes, formato: inteiro, formatoEixo: curto });
    if (s.acumulado) g.push({ titulo: 'Novos seguidores somados', nota: 'o LinkedIn não desconta quem deixou de seguir', forma: 'linha', largo: true, area: true, dados: s.acumulado, formato: (v) => inteiro(v) + ' novos seguidores' });
    if (s.funil.length > 1) g.push({ titulo: 'Sua busca de emprego', forma: 'deitadas', dados: s.funil, formato: inteiro });
    if (s.candidaturasMes?.length) g.push({ titulo: 'Candidaturas por mês', forma: 'colunas', dados: s.candidaturasMes, formato: inteiro });
    if (s.cargosCandidatados?.length) g.push({ titulo: 'Cargos em que você se candidatou', forma: 'deitadas', dados: s.cargosCandidatados, formato: inteiro });
    if (s.conexoesMes?.length) g.push({ titulo: 'Novas conexões por mês', forma: 'colunas', dados: s.conexoesMes, formato: inteiro });
    for (const [chave, titulo] of [['senioridade', 'Nível'], ['cargo', 'Cargos'], ['setor', 'Setores'], ['cidade', 'Cidades'], ['tamanho', 'Tamanho das empresas']]) {
      /* Com os dois públicos, ficam lado a lado: o primeiro do par sempre começa a linha. */
      const pares = Object.entries(PUBLICOS).map(([k, t]) => [t, (publicos[k]?.[chave] || []).filter((x) => x.valor > 0)]).filter(([, dados]) => dados.length);
      pares.forEach(([t, dados], i) => g.push({ titulo: titulo + ' ' + t.de, nota: '% ' + t.entre, forma: 'deitadas', par: pares.length > 1 && i === 0, dados, formato: pct }));
    }
    if (s.publicacoes?.length) g.push({ titulo: 'Seus posts com mais impressões', forma: 'deitadas', dados: s.publicacoes.map((x) => ({ nome: 'Post de ' + dataCurta(x.data), valor: x.impressoes })), formato: inteiro });
    return g;
  }

  let observador;
  function desenhar(onde, metricas) {
    observador?.disconnect(); esconderDica();
    const larguras = new WeakMap();
    const pintar = (area, g) => {
      const L = Math.round(area.clientWidth); if (!L || larguras.get(area) === L) return;
      const nova = larguras.has(area); larguras.set(area, L);
      const f = FORMAS[g.forma](L, g); f.setAttribute('role', 'img'); f.setAttribute('aria-label', g.titulo);
      if (nova) f.querySelectorAll('.barra, .traco').forEach((b) => { b.style.animation = 'none'; });
      area.replaceChildren(f);
    };
    const porArea = new Map();
    /* Desenha quando o gráfico entra na tela, para a animação ser vista. */
    const chegada = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { chegada.unobserve(x.target); pintar(x.target, porArea.get(x.target)); medida.observe(x.target); } }), { rootMargin: '0px 0px -40px' });
    const medida = new ResizeObserver((l) => l.forEach((x) => pintar(x.target, porArea.get(x.target))));
    observador = { disconnect() { chegada.disconnect(); medida.disconnect(); } };
    onde.replaceChildren(...lista(metricas).map((g) => {
      const f = html('figure', null, 'grafico' + (g.largo ? ' largo' : '') + (g.par ? ' par' : '')), t = html('figcaption', g.titulo), area = html('div');
      if (g.nota) t.append(html('small', g.nota));
      area.style.minHeight = (g.forma === 'deitadas' ? Math.min(MAIORES, g.dados.length) * 40 : g.forma === 'calendario' ? 150 : 230) + 'px';
      porArea.set(area, g); f.append(t, area, tabela(g)); chegada.observe(area); return f;
    }));
  }

  P.graficos = { desenhar, html };
})(typeof globalThis !== 'undefined' ? globalThis : this);

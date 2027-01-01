(function () {
  'use strict';
  const { leitor, metricas, cartao, cenas, gif, graficos } = Panthera;
  const $ = (id) => document.getElementById(id), { html } = graficos, { CATALOGO } = metricas;
  const FUNIL = [['candidaturas', 'Candidaturas'], ['respostas', 'Respostas'], ['entrevistas', 'Entrevistas'], ['propostas', 'Propostas'], ['visitas', 'Visitas ao perfil'], ['buscas', 'Aparições em buscas']];
  const MODELOS = [['ano', 'Meu ano'], ['emprego', 'Quero emprego'], ['graficos', 'Gráficos']];

  const exemplo = metricas.exemplo();
  let dados = exemplo, ehExemplo = true, m, foto = null, modelo = 'ano', fraseEscrita = false, pedido = null, cor = cenas.tons('#ff1fa8');
  const escolhas = { ano: null, emprego: null };
  let mexeu = false, doGif = {}, graficosEscolhidos = ['semanas', 'dias'];

  const fraseDe = () => (modelo === 'emprego' ? 'Em busca de oportunidades' : 'Meu ' + m.ano);

  function blocos() {
    const tipo = modelo === 'emprego' ? 'emprego' : 'ano', lista = escolhas[tipo] ||= metricas.escolher(tipo, m.numeros).map((chave) => ({ chave }));
    while (lista.length < 4) lista.push({ chave: 'nenhum' });
    return lista;
  }
  const mostrar = (b) => (b.chave === 'nenhum' ? { valor: '', rotulo: '' } : b.chave === 'proprio' ? { valor: (b.valor || '').trim(), rotulo: (b.rotulo || '').trim() } : { valor: CATALOGO[b.chave][1](m.numeros[b.chave]), rotulo: CATALOGO[b.chave][0] });
  const estado = () => ({
    cor, foto, modelo, cena: $('cena').value, nome: $('nome').value.trim(), chip: $('frase').value.trim(), exemplo: ehExemplo,
    periodo: m.periodoTexto, blocos: blocos().map(mostrar), graficos: graficosEscolhidos.filter((k) => doGif[k]).map((k) => doGif[k])
  });

  /* ---------- prévia ---------- */
  const tela = $('previa'), contexto = tela.getContext('2d'), parado = matchMedia('(prefers-reduced-motion: reduce)');
  let visivel = true, atual, ultimo = 0;
  new IntersectionObserver(([x]) => { visivel = x.isIntersecting; }).observe(tela);
  function animar(agora) {
    requestAnimationFrame(animar);
    if (!atual || !visivel || pedido || agora - ultimo < 32) return;
    ultimo = agora;
    cartao.pintar(contexto, parado.matches ? .7 : agora / (cartao.QUADROS * cartao.ATRASO * 10) % 1, atual);
  }

  function mudouCartao() {
    if (pedido) { pedido.abort(new DOMException('cancelado', 'AbortError')); pedido = null; botaoLivre(); }
    $('aviso-gif').textContent = '';
    if (!fraseEscrita) $('frase').value = fraseDe();
    atual = estado();
  }

  function montarNumeros() {
    if (modelo === 'graficos') {
      $('numeros').replaceChildren(...[0, 1].map((i) => {
        const r = html('label', i ? 'Gráfico de baixo' : 'Gráfico de cima'), s = html('select');
        for (const [k, g] of Object.entries(doGif)) s.add(new Option(g.titulo, k));
        s.add(new Option('Nenhum', '')); s.value = doGif[graficosEscolhidos[i]] ? graficosEscolhidos[i] : '';
        s.onchange = () => { graficosEscolhidos[i] = s.value; mudouCartao(); }; r.append(s); return r;
      }));
      return;
    }
    $('numeros').replaceChildren(...blocos().flatMap((b, i) => {
      const r = html('label', 'Número ' + (i + 1)), s = html('select');
      for (const [k, [nome]] of Object.entries(CATALOGO)) if (m.numeros[k] != null) s.add(new Option(nome, k));
      s.add(new Option('Escrever o meu', 'proprio')); s.add(new Option('Nenhum', 'nenhum')); s.value = b.chave;
      s.onchange = () => { mexeu = true; b.chave = s.value; delete b.guardada; montarNumeros(); mudouCartao(); }; r.append(s);
      if (b.chave !== 'proprio') return [r];
      const campo = (chave, dica, max) => { const e = html('input'); Object.assign(e, { value: b[chave] || '', placeholder: dica, maxLength: max }); e.setAttribute('aria-label', dica); e.oninput = () => { b[chave] = e.value; mudouCartao(); }; return e; };
      const caixa = html('label', 'O que escrever'); caixa.append(campo('valor', 'Número', 10), campo('rotulo', 'O que ele é', 26)); return [r, caixa];
    }));
  }

  /* ---------- painel ---------- */
  function montarPainel() {
    $('selo').textContent = ehExemplo ? 'exemplo, com números inventados' : m.periodoTexto;
    const ordem = ['impressoes', 'alcance', 'engajamentos', 'taxaEngajamento', 'totalSeguidores', 'novosSeguidores', 'conversao', 'embalo', 'diaPostar', 'diaForte', 'melhorDia', 'decisoresVeem', 'decisoresSeguem', 'decisores', 'rhVeem', 'rhSeguem', 'rh', 'candidaturas', 'empresasDiferentes', 'taxaResposta', 'taxaEntrevista', 'propostas', 'visitas', 'buscas', 'vagasSalvas', 'conexoes', 'convitesEnviados'];
    $('fichas').replaceChildren(...ordem.filter((k) => m.numeros[k] != null).map((k) => {
      const f = html('div', null, 'ficha'), [nome, formato] = CATALOGO[k]; f.append(html('b', formato(m.numeros[k])), html('span', k === 'novosSeguidores' ? 'Novos seguidores. O LinkedIn não desconta quem saiu, então pode passar do total' : nome));
      if (typeof m.numeros[k] === 'number') f.title = metricas.decimal(m.numeros[k], 2);
      return f;
    }));
    graficos.desenhar($('graficos'), m);
    $('dicas').replaceChildren(...m.dicas.map((d) => { const x = html('div'); x.append(html('h3', d.titulo), html('p', d.texto)); return x; }));
    /* A mesma empresa pode estar entre quem vê e quem segue: aparece uma vez só. */
    const empresas = ehExemplo ? [] : [...new Map(['veem', 'seguem', 'geral'].flatMap((k) => m.publicos[k]?.empresa || []).map((e) => [e.nome, e])).values()];
    $('empresas-bloco').hidden = !empresas.length;
    $('empresas').replaceChildren(...empresas.map((e) => {
      const li = html('li'), links = html('span'), q = encodeURIComponent;
      for (const [texto, url] of [['Vagas', 'https://www.linkedin.com/jobs/search/?keywords=' + q(e.nome)], ['Recrutadores', 'https://www.linkedin.com/search/results/people/?keywords=' + q('recrutador ' + e.nome)]]) {
        const a = html('a', texto); Object.assign(a, { href: url, target: '_blank', rel: 'noopener noreferrer' }); a.setAttribute('aria-label', `${texto} de ${e.nome}`); links.append(a);
      }
      li.append(html('span', e.nome), links); return li;
    }));
    $('resumo-bloco').hidden = ehExemplo || !m.resumo; $('resumo').textContent = m.resumo;
  }

  function recalcular() {
    m = metricas.calcular(dados, $('periodo').value || 'tudo');
    doGif = metricas.graficosDoCartao(m);
    /* Nem todo número existe em todo período. Sem escolha da pessoa, sugere de novo; com escolha, ela volta quando o número voltar. */
    if (!mexeu) escolhas.ano = escolhas.emprego = null;
    for (const lista of Object.values(escolhas)) lista?.forEach((b) => {
      if (b.guardada && m.numeros[b.guardada] != null) { b.chave = b.guardada; delete b.guardada; }
      if (CATALOGO[b.chave] && m.numeros[b.chave] == null) { b.guardada = b.chave; b.chave = 'nenhum'; }
    });
    montarNumeros(); montarPainel(); mudouCartao();
  }
  function novosDados() {
    const p = $('periodo'), anos = dados.estatisticas ? metricas.anos(dados.estatisticas) : [];
    p.replaceChildren(new Option('Tudo o que está no arquivo', 'tudo'), ...anos.map((a) => new Option('Só ' + a, a)));
    escolhas.ano = escolhas.emprego = null; mexeu = false; graficosEscolhidos = ['semanas', 'dias']; recalcular();
  }

  /* ---------- entrada ---------- */
  async function receber(arquivos) {
    if (!arquivos.length) return;
    $('aviso').textContent = 'Lendo…';
    const base = ehExemplo ? { conta: {}, funil: lerFunil() } : { ...dados, conta: { ...dados.conta } }, erros = [];
    let certos = 0, falta = '';
    for (const a of arquivos) {
      try {
        const r = await leitor.lerArquivo(a); certos++;
        if (r.estatisticas) {
          const { faltam } = r.estatisticas;
          falta = faltam?.length ? `O LinkedIn mandou este arquivo sem ${faltam.join(' e sem ')}. Para ver esses dados, exporte um período menor, como 28 dias.` : '';
          base.estatisticas = r.estatisticas; if (r.estatisticas.nome) $('nome').value = r.estatisticas.nome; }
        if (r.conta) base.conta = leitor.juntarContas(base.conta, r.conta);
      } catch (e) { erros.push(e instanceof leitor.ErroDeLeitura ? e.message : 'Não consegui abrir ' + a.name + '.'); }
    }
    if (certos) {
      if (ehExemplo && $('nome').value === exemplo.estatisticas.nome) $('nome').value = '';
      ehExemplo = false; dados = base; novosDados();
    }
    $('aviso').textContent = [...erros, certos ? 'Pronto, seu cartão está na prévia.' : '', falta].filter(Boolean).join(' ');
  }
  function lerFunil() {
    const f = {};
    for (const [k] of FUNIL) { const v = $('f-' + k).value; if (v !== '' && +v >= 0) f[k] = Math.floor(+v); }
    return f;
  }
  $('funil').append(...FUNIL.map(([k, nome]) => {
    const l = html('label', nome), i = html('input'); Object.assign(i, { type: 'number', min: 0, max: 9999999, id: 'f-' + k, inputMode: 'numeric' }); l.append(i);
    i.onchange = () => {
      if (ehExemplo) { ehExemplo = false; dados = { conta: {} }; if ($('nome').value === exemplo.estatisticas.nome) $('nome').value = ''; }
      dados = { ...dados, funil: lerFunil() }; escolhas.emprego = null; if (modelo !== 'emprego') trocarModelo('emprego'); recalcular();
    };
    return l;
  }));

  $('arquivo').onchange = (e) => { receber([...e.target.files]); e.target.value = ''; };
  for (const ev of ['dragover', 'drop']) addEventListener(ev, (e) => e.preventDefault());
  $('solte').ondragover = () => $('solte').classList.add('sobre');
  $('solte').ondragleave = () => $('solte').classList.remove('sobre');
  $('solte').ondrop = (e) => { $('solte').classList.remove('sobre'); receber([...e.dataTransfer.files]); };

  /* ---------- controles ---------- */
  function trocarModelo(novo) {
    modelo = novo;
    $('circulo').hidden = modelo === 'graficos';
    for (const b of $('modelos').children) b.setAttribute('aria-pressed', b.dataset.modelo === modelo);
  }
  $('modelos').append(...MODELOS.map(([k, nome]) => { const b = html('button', nome); b.type = 'button'; b.dataset.modelo = k; b.onclick = () => { trocarModelo(k); montarNumeros(); mudouCartao(); }; return b; }));
  for (const [k, [nome]] of Object.entries(cenas.LISTA)) $('cena').add(new Option(nome, k));
  function trocarCor(hex, livre) {
    cor = cenas.tons(hex);
    for (const b of $('cores').querySelectorAll('button')) b.setAttribute('aria-pressed', !livre && b.dataset.cor === hex);
    $('cor-livre').parentElement.classList.toggle('marcada', !!livre);
    if (m) mudouCartao();
  }
  $('cores').prepend(...Object.entries(cenas.PALETAS).map(([nome, hex]) => {
    const b = html('button'), k = cenas.tons(hex);
    b.type = 'button'; b.dataset.cor = hex; b.title = nome; b.setAttribute('aria-label', nome);
    b.style.background = `linear-gradient(135deg, ${k.medio}, ${k.base} 40%, ${k.luz} 55%, ${k.base} 75%)`;
    b.onclick = () => trocarCor(hex); return b;
  }));
  $('cor-livre').oninput = () => trocarCor($('cor-livre').value, true);
  trocarCor('#ff1fa8');
  $('cena').onchange = $('nome').oninput = $('tamanho').onchange = mudouCartao;
  $('frase').oninput = () => { fraseEscrita = $('frase').value !== ''; mudouCartao(); };
  $('periodo').onchange = recalcular;
  async function trocarFoto(arquivo) {
    try { foto = arquivo ? await createImageBitmap(arquivo) : null; } catch { $('aviso-gif').textContent = 'Não consegui abrir essa foto. Tente uma em JPG ou PNG.'; return; }
    $('circulo').classList.toggle('com-foto', !!foto); $('tirar-foto').hidden = !foto;
    $('circulo-texto').textContent = foto ? 'Trocar' : '+ Foto'; $('foto-texto').textContent = foto ? 'Trocar foto' : 'Colocar minha foto';
    /* O modelo de gráficos não tem círculo: volta para um que mostra a foto. */
    if (foto && modelo === 'graficos') { trocarModelo('ano'); montarNumeros(); }
    mudouCartao();
  }
  $('foto').onchange = (e) => { if (e.target.files[0]) trocarFoto(e.target.files[0]); e.target.value = ''; };
  $('tirar-foto').onclick = () => trocarFoto(null);
  $('moldura').ondrop = (e) => { if (e.dataTransfer.files[0]) trocarFoto(e.dataTransfer.files[0]); };
  $('copiar').onclick = async () => {
    try { await navigator.clipboard.writeText(m.resumo); $('copiar').textContent = 'Copiado'; } catch { getSelection().selectAllChildren($('resumo')); $('copiar').textContent = 'Selecionado, use Ctrl+C'; }
    setTimeout(() => { $('copiar').textContent = 'Copiar texto'; }, 2500);
  };

  /* ---------- downloads ---------- */
  function salvar(blob, ext) {
    const a = html('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = `panthera-linkedin-${modelo}-${m.ano}.${ext}`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function botaoLivre() { $('baixar-gif').disabled = false; $('baixar-gif').textContent = 'Baixar GIF'; $('andamento').hidden = true; }
  $('baixar-gif').onclick = async () => {
    const meu = pedido = new AbortController(), k = +$('tamanho').value, congelado = estado();
    $('baixar-gif').disabled = true; $('baixar-gif').textContent = 'Criando o GIF…'; $('andamento').hidden = false; $('andamento').value = 0; $('aviso-gif').textContent = '';
    try {
      const blob = await gif.gerar({ largura: Math.round(cartao.L * k), altura: Math.round(cartao.A * k), quadros: cartao.QUADROS, atraso: cartao.ATRASO, sinal: meu.signal, desenhar: (c, t) => cartao.pintar(c, t, congelado), aviso: (v) => { $('andamento').value = v; } });
      salvar(blob, 'gif'); $('aviso-gif').textContent = `GIF pronto, com ${metricas.decimal(blob.size / 1e6)} MB.`;
    } catch (e) { if (e.name !== 'AbortError') $('aviso-gif').textContent = 'O GIF não terminou neste aparelho. Tente o tamanho mais leve.'; }
    if (pedido === meu) { pedido = null; botaoLivre(); }
  };
  $('baixar-png').onclick = () => {
    const c = document.createElement('canvas'); c.width = cartao.L; c.height = cartao.A; cartao.pintar(c.getContext('2d'), .7, estado());
    c.toBlob((b) => salvar(b, 'png'), 'image/png');
  };

  /* ---------- início ---------- */
  (async () => {
    await Promise.all([400, 500, 600, 700, 800].map((p) => document.fonts.load(p + ' 20px Inter').catch(() => {})));
    $('nome').value = exemplo.estatisticas.nome; trocarModelo('ano'); novosDados(); requestAnimationFrame(animar);
  })();
})();

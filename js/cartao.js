/* Pinta o cartão inteiro em um instante t do laço. A prévia, o PNG e o GIF usam esta mesma função. */
(function (raiz) {
  'use strict';
  const P = raiz.Panthera = raiz.Panthera || {};
  const { metal, suave, volta, TAU } = P.cenas;
  const L = 1080, A = 1350, QUADROS = 36, ATRASO = 8, M = 80;
  const FONTE = 'Inter,"Segoe UI",Roboto,Arial,sans-serif';
  const BRANCO = '#ffffff', CINZA = '#d6d1d5', ENDERECO = 'marianabsctba.github.io/Panthera_LinkedIn';

  const letra = (c, peso, tam) => { c.font = `${peso} ${tam}px ${FONTE}`; };
  function caber(c, texto, peso, tam, largura) {
    letra(c, peso, tam);
    while (c.measureText(texto).width > largura && tam > 16) letra(c, peso, tam -= 2);
    return tam;
  }
  function reduzir(c, texto, largura) {
    if (c.measureText(texto).width <= largura) return texto;
    while (texto && c.measureText(texto + '…').width > largura) texto = texto.slice(0, -1);
    return texto.trimEnd() + '…';
  }
  function escrever(c, texto, x, y, cor, alinha = 'left') { c.textAlign = alinha; c.fillStyle = cor; c.fillText(texto, x, y); }
  /* Foto no círculo; sem foto, entram as iniciais. */
  function retrato(c, e, t) {
    const x = L / 2, y = 282, r = 196, cor = e.cor;
    c.save(); c.shadowColor = cor.base; c.shadowBlur = 60; c.fillStyle = cor.tela; c.beginPath(); c.arc(x, y, r + 20, 0, TAU); c.fill(); c.restore();
    const giro = c.createConicGradient(t * TAU, x, y); [cor.medio, cor.base, cor.luz, cor.claro, cor.medio, cor.luz, cor.base, cor.medio].forEach((k, i, l) => giro.addColorStop(i / (l.length - 1), k));
    c.fillStyle = giro; c.beginPath(); c.arc(x, y, r + 7, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.fillStyle = cor.escuro; c.fillRect(x - r, y - r, r * 2, r * 2);
    if (e.foto) { const lado = Math.min(e.foto.width, e.foto.height); c.drawImage(e.foto, (e.foto.width - lado) / 2, (e.foto.height - lado) * .35, lado, lado, x - r, y - r, r * 2, r * 2); } else {
      const p = e.nome.split(/\s+/).filter(Boolean), iniciais = ((p[0] || '')[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '');
      letra(c, 800, 170); escrever(c, iniciais.toUpperCase(), x, y + 61, metal(c, x - 150, y - 90, x + 150, y + 90, t, [cor.claro, cor.luz, cor.base, cor.claro]), 'center');
    }
    c.restore();
  }
  function titulo(c, e, y, t) {
    const cor = e.cor; letra(c, 800, 92); c.save(); c.shadowColor = cor.base; c.shadowBlur = 34;
    escrever(c, 'Panthera LinkedIn', L / 2, y, metal(c, 120, y - 80, 960, y, t, ['#ffffff', '#ffffff', cor.claro, '#ffffff', '#ffffff']), 'center'); c.restore();
    if (!e.chip) return;
    caber(c, e.chip, 700, 36, 820); const l = c.measureText(e.chip).width + 52;
    c.fillStyle = cor.base; c.beginPath(); c.roundRect((L - l) / 2, y + 32, l, 62, 31); c.fill(); escrever(c, e.chip, L / 2, y + 76, cor.sobreBase, 'center');
  }
  function rodape(c, e) {
    letra(c, 700, 32); escrever(c, reduzir(c, e.nome, 500), M, 1236, BRANCO);
    letra(c, 500, 27); escrever(c, e.exemplo ? 'números de exemplo' : e.periodo, L - M, 1236, CINZA, 'right');
    letra(c, 600, 28); escrever(c, ENDERECO, L / 2, 1300, e.cor.claro, 'center');
  }

  function numeros(c, e, t) {
    retrato(c, e, t); titulo(c, e, 618, t);
    const cheios = e.blocos.filter((b) => b.valor), so = cheios.length === 1, linhas = Math.ceil(cheios.length / 2);
    cheios.forEach((b, i) => {
      const x = cheios.length % 2 && i === cheios.length - 1 ? L / 2 : i % 2 ? 792 : 288, y = linhas === 1 ? 960 : 862 + (i >> 1) * 204;
      caber(c, b.valor, 800, so ? 200 : 124, so ? 900 : 460); c.save(); c.shadowColor = e.cor.base; c.shadowBlur = 30;
      escrever(c, b.valor, x, y, metal(c, x - 240, y - 100, x + 240, y, volta(t + i * .12), [e.cor.claro, e.cor.luz, '#ffffff', e.cor.claro]), 'center'); c.restore();
      caber(c, b.rotulo, 600, 36, 470); escrever(c, b.rotulo, x, y + 60, BRANCO, 'center');
    });
  }

  /* Cada gráfico ocupa 290 px a partir de y, se desenha e fica parado para leitura. */
  const TIPOS = {
    linha(c, y, { dados, formato }, t, entra, cor) {
      const l = L - M * 2, base = y + 290, h = 215, valores = dados.map((d) => d.valor), teto = Math.max(...valores, 1), p = entra(.02, .42), pico = valores.indexOf(teto);
      const pt = (i) => [M + l * i / Math.max(1, valores.length - 1), base - h * Math.max(0, valores[i]) / teto];
      c.save(); c.beginPath(); c.rect(0, 0, M + l * p + (p > .99 ? 20 : 0), A); c.clip(); c.beginPath(); valores.forEach((_, i) => c.lineTo(...pt(i)));
      c.strokeStyle = metal(c, M, 0, M + l, 0, t, [cor.base, cor.luz, cor.base]); c.lineWidth = 6; c.lineJoin = 'round'; c.stroke(); c.restore();
      if (pico < 0 || pico / Math.max(1, valores.length - 1) > p || !p) return;
      const [px, py] = pt(pico), fim = px > L / 2;
      c.fillStyle = BRANCO; c.beginPath(); c.arc(px, py, 9, 0, TAU); c.fill(); letra(c, 700, 38); escrever(c, formato(teto), px + (fim ? -24 : 24), py + 13, BRANCO, fim ? 'right' : 'left');
    },
    colunas(c, y, { dados, formato }, t, entra, cor) {
      const teto = Math.max(...dados.map((v) => v.valor), 1e-9), forte = dados.reduce((a, v) => (v.valor > a.valor ? v : a)), passo = (L - M * 2) / dados.length, larg = Math.min(92, passo * .68);
      dados.forEach((v, i) => {
        const p = entra(.12 + i * .025, .42 + i * .025), x = M + passo * (i + .5), h = 180 * Math.max(0, v.valor) / teto * p, f = v === forte;
        c.fillStyle = f ? cor.base : cor.medio; c.beginPath(); c.roundRect(x - larg / 2, y + 245 - h, larg, h, [8, 8, 0, 0]); c.fill();
        letra(c, f ? 700 : 400, 26); escrever(c, v.nome.slice(0, 3), x, y + 286, f ? BRANCO : CINZA, 'center');
        if (f) { c.globalAlpha = p; letra(c, 700, 30); escrever(c, formato(v.valor), Math.min(L - M - 50, Math.max(M + 50, x)), y + 233 - h, BRANCO, 'center'); c.globalAlpha = 1; }
      });
    },
    deitadas(c, y, { dados, formato }, t, entra, cor) {
      const lista = dados.slice(0, 4), teto = Math.max(...lista.map((v) => v.valor), 1e-9), l = L - M * 2;
      lista.forEach((v, i) => {
        const yy = y + 64 + i * 66; letra(c, 400, 29); escrever(c, reduzir(c, v.nome, l - 150), M, yy, CINZA); letra(c, 700, 29); escrever(c, formato(v.valor), L - M, yy, BRANCO, 'right');
        c.fillStyle = cor.escuro; c.fillRect(M, yy + 14, l, 7);
        c.fillStyle = metal(c, M, 0, M + l, 0, t, [cor.base, cor.claro, cor.base]); c.fillRect(M, yy + 14, l * v.valor / teto * entra(.1 + i * .05, .42 + i * .05), 7);
      });
    }
  };
  function graficos(c, e, t) {
    const some = 1 - suave((t - .94) / .06), entra = (de, ate) => suave((t - de) / (ate - de)) * some;
    titulo(c, e, 200, t);
    e.graficos.forEach((g, i) => {
      const y = e.graficos.length === 1 ? 600 : 420 + i * 400;
      letra(c, 600, 34); escrever(c, g.titulo, M, y, BRANCO); TIPOS[g.forma](c, y, g, t, entra, e.cor);
    });
  }

  function pintar(c, t, e) {
    t = volta(t);
    c.save(); c.setTransform(c.canvas.width / L, 0, 0, c.canvas.height / A, 0, 0); c.globalAlpha = 1; c.textBaseline = 'alphabetic';
    c.fillStyle = e.cor.tela; c.fillRect(0, 0, L, A);
    c.save(); P.cenas.LISTA[e.cena][1](c, L, A, t, e.cor); c.restore();
    if (e.modelo === 'graficos') {
      /* Aqui o texto começa no alto, então o desenho some mais cedo. */
      const g = c.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, e.cor.tela + '40'); g.addColorStop(.4, e.cor.tela + '99'); g.addColorStop(1, e.cor.tela); c.fillStyle = g; c.fillRect(0, 0, L, A); graficos(c, e, t);
    } else numeros(c, e, t);
    rodape(c, e);
    c.restore();
  }

  P.cartao = { pintar, L, A, QUADROS, ATRASO };
})(typeof globalThis !== 'undefined' ? globalThis : this);

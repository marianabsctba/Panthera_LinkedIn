/* Pinta o cartão inteiro em um instante t do laço. A prévia, o PNG e o GIF usam esta mesma função. */
(function (raiz) {
  'use strict';
  const P = raiz.Panthera = raiz.Panthera || {};
  const { metal, suave, volta, TAU } = P.cenas;
  const L = 1080, A = 1350, QUADROS = 36, ATRASO = 8, M = 80;
  const FONTE = 'Inter,"Segoe UI",Roboto,Arial,sans-serif';
  const BRANCO = '#ffffff', ROSA = '#ff8fd2', CINZA = '#c9c3c7';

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
  function rodape(c, e, t) {
    let x = M;
    if (e.foto) {
      const r = 36, cx = M + r, cy = 1270, lado = Math.min(e.foto.width, e.foto.height);
      c.fillStyle = metal(c, cx - r, cy - r, cx + r, cy + r, t); c.beginPath(); c.arc(cx, cy, r + 4, 0, TAU); c.fill();
      c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
      c.drawImage(e.foto, (e.foto.width - lado) / 2, (e.foto.height - lado) * .35, lado, lado, cx - r, cy - r, r * 2, r * 2); c.restore();
      x += r * 2 + 24;
    }
    letra(c, 600, 30); escrever(c, reduzir(c, e.nome, 600 - x), x, 1281, BRANCO);
    letra(c, 400, 26); escrever(c, e.exemplo ? 'números de exemplo' : e.periodo, L - M, 1281, CINZA, 'right');
  }

  /* Um número grande e três pequenos. Quem passa pelo feed lê em um segundo. */
  function numeros(c, e, t) {
    P.cenas.pantera(c, e.logo, L / 2, 320, 380, t);
    caber(c, e.chip, 500, 40, L - M * 2); escrever(c, e.chip, L / 2, 612, ROSA, 'center');
    const [maior, ...resto] = e.blocos, menores = resto.filter((b) => b.valor);
    if (maior.valor) {
      caber(c, maior.valor, 800, 220, L - M * 2); escrever(c, maior.valor, L / 2, 838, metal(c, 120, 660, 960, 840, t, ['#ffffff', '#ffffff', '#ff8fd2', '#ffffff', '#ffffff']), 'center');
      caber(c, maior.rotulo, 500, 42, L - M * 2); escrever(c, maior.rotulo, L / 2, 926, CINZA, 'center');
    }
    menores.forEach((b, i) => {
      const x = L / 2 + (i - (menores.length - 1) / 2) * 312;
      caber(c, b.valor, 700, 66, 280); escrever(c, b.valor, x, 1078, BRANCO, 'center');
      caber(c, b.rotulo, 400, 29, 288); escrever(c, b.rotulo, x, 1124, CINZA, 'center');
    });
  }

  /* Cada gráfico ocupa 290 px a partir de y, se desenha e fica parado para leitura. */
  const TIPOS = {
    linha(c, y, { dados, formato }, t, entra) {
      const l = L - M * 2, base = y + 290, h = 215, valores = dados.map((d) => d.valor), teto = Math.max(...valores, 1), p = entra(.02, .42), pico = valores.indexOf(teto);
      const pt = (i) => [M + l * i / Math.max(1, valores.length - 1), base - h * Math.max(0, valores[i]) / teto];
      c.save(); c.beginPath(); c.rect(0, 0, M + l * p + (p > .99 ? 20 : 0), A); c.clip(); c.beginPath(); valores.forEach((_, i) => c.lineTo(...pt(i)));
      c.strokeStyle = metal(c, M, 0, M + l, 0, t, ['#ff1fa8', '#ffc4e8', '#ff1fa8']); c.lineWidth = 6; c.lineJoin = 'round'; c.stroke(); c.restore();
      if (pico < 0 || pico / Math.max(1, valores.length - 1) > p || !p) return;
      const [px, py] = pt(pico), fim = px > L / 2;
      c.fillStyle = BRANCO; c.beginPath(); c.arc(px, py, 9, 0, TAU); c.fill(); letra(c, 700, 38); escrever(c, formato(teto), px + (fim ? -24 : 24), py + 13, BRANCO, fim ? 'right' : 'left');
    },
    colunas(c, y, { dados, formato }, t, entra) {
      const teto = Math.max(...dados.map((v) => v.valor), 1e-9), forte = dados.reduce((a, v) => (v.valor > a.valor ? v : a)), passo = (L - M * 2) / dados.length, larg = Math.min(92, passo * .68);
      dados.forEach((v, i) => {
        const p = entra(.12 + i * .025, .42 + i * .025), x = M + passo * (i + .5), h = 180 * Math.max(0, v.valor) / teto * p, f = v === forte;
        c.fillStyle = f ? '#ff1fa8' : '#4a2a3e'; c.beginPath(); c.roundRect(x - larg / 2, y + 245 - h, larg, h, [8, 8, 0, 0]); c.fill();
        letra(c, f ? 700 : 400, 26); escrever(c, v.nome.slice(0, 3), x, y + 286, f ? BRANCO : CINZA, 'center');
        if (f) { c.globalAlpha = p; letra(c, 700, 30); escrever(c, formato(v.valor), Math.min(L - M - 50, Math.max(M + 50, x)), y + 233 - h, BRANCO, 'center'); c.globalAlpha = 1; }
      });
    },
    deitadas(c, y, { dados, formato }, t, entra) {
      const lista = dados.slice(0, 4), teto = Math.max(...lista.map((v) => v.valor), 1e-9), l = L - M * 2;
      lista.forEach((v, i) => {
        const yy = y + 64 + i * 66; letra(c, 400, 29); escrever(c, reduzir(c, v.nome, l - 150), M, yy, CINZA); letra(c, 700, 29); escrever(c, formato(v.valor), L - M, yy, BRANCO, 'right');
        c.fillStyle = '#241820'; c.fillRect(M, yy + 14, l, 7);
        c.fillStyle = metal(c, M, 0, M + l, 0, t, ['#ff1fa8', '#ff8fd2', '#ff1fa8']); c.fillRect(M, yy + 14, l * v.valor / teto * entra(.1 + i * .05, .42 + i * .05), 7);
      });
    }
  };
  function graficos(c, e, t) {
    const some = 1 - suave((t - .94) / .06), entra = (de, ate) => suave((t - de) / (ate - de)) * some;
    P.cenas.pantera(c, e.logo, L / 2, 190, 220, t);
    caber(c, e.chip, 500, 40, L - M * 2); escrever(c, e.chip, L / 2, 372, ROSA, 'center');
    e.graficos.forEach((g, i) => {
      const y = e.graficos.length === 1 ? 680 : 470 + i * 420;
      letra(c, 600, 34); escrever(c, g.titulo, M, y, BRANCO); TIPOS[g.forma](c, y, g, t, entra);
    });
  }

  function pintar(c, t, e) {
    t = volta(t);
    c.save(); c.setTransform(c.canvas.width / L, 0, 0, c.canvas.height / A, 0, 0); c.globalAlpha = 1; c.textBaseline = 'alphabetic';
    c.fillStyle = '#070506'; c.fillRect(0, 0, L, A);
    c.save(); P.cenas.LISTA[e.cena][1](c, L, A, t); c.restore();
    /* Abaixo do desenho é preto liso, para o texto ser lido sem esforço. */
    const de = e.modelo === 'graficos' ? 180 : 440, g = c.createLinearGradient(0, de, 0, de + 130); g.addColorStop(0, 'rgba(7,5,6,0)'); g.addColorStop(1, '#070506'); c.fillStyle = g; c.fillRect(0, de, L, A - de);
    (e.modelo === 'graficos' ? graficos : numeros)(c, e, t); rodape(c, e, t);
    c.restore();
  }

  P.cartao = { pintar, L, A, QUADROS, ATRASO };
})(typeof globalThis !== 'undefined' ? globalThis : this);

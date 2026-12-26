/* Fundos do cartão. Toda cena recebe t de 0 a 1 e termina igual ao começo, para o GIF repetir sem salto. */
(function (raiz) {
  'use strict';
  const P = raiz.Panthera = raiz.Panthera || {};
  const TAU = Math.PI * 2;
  const METAL = ['#a81a78', '#ff1fa8', '#ffe3f4', '#ff6cc6', '#ff1fa8', '#a81a78'];

  /* Degradê metálico que desliza; o padrão se repete, então t=0 e t=1 são iguais. */
  function metal(c, x0, y0, x1, y1, t, cores = METAL) {
    const dx = x1 - x0, dy = y1 - y0, g = c.createLinearGradient(x0 - dx * (1 - t), y0 - dy * (1 - t), x1 + dx * t, y1 + dy * t);
    for (let r = 0; r < 2; r++) cores.forEach((cor, i) => g.addColorStop((r + i / (cores.length - 1)) / 2, cor));
    return g;
  }
  const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const volta = (x) => ((x % 1) + 1) % 1;

  function limpo() {}

  /* Fitas de metal líquido: cada fita é um tubo, com traços cada vez mais finos e claros. */
  function fitas(c, L, A, t) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let f = 0; f < 5; f++) {
      const p = new Path2D();
      for (let x = -60; x <= L + 60; x += 20) {
        const u = x / L;
        p.lineTo(x, -20 + f * 95 + Math.sin(u * 4.2 + f * .55 + t * TAU) * 62 + Math.sin(u * 7.5 - f * .8 - t * TAU) * 24 + u * 70);
      }
      [[34, .1], [24, .2], [14, .45], [6, .9]].forEach(([l, a], i) => {
        c.globalAlpha = a * .62; c.lineWidth = l; c.strokeStyle = metal(c, 0, f * 60, L, 300 + f * 60, volta(t + f * .2), i < 3 ? ['#3a0b28', '#a81a78', '#ff1fa8', '#7d1257', '#3a0b28'] : undefined); c.stroke(p);
      });
    }
    c.globalAlpha = 1;
    /* Abre um vão preto no meio, para nenhuma fita cruzar a pantera. */
    const g = c.createRadialGradient(L / 2, 330, 210, L / 2, 330, 430); g.addColorStop(0, '#070506'); g.addColorStop(1, 'rgba(7,5,6,0)'); c.fillStyle = g; c.fillRect(0, 0, L, A);
  }

  /* Um golpe de garras de cada lado, um depois do outro. */
  function garras(c, L, A, t) {
    for (const [cx, fase, lado] of [[110, 0, 1], [L - 110, .5, -1]]) {
      const f = volta(t + fase), some = 1 - suave((f - .6) / .3), rasgo = suave(f / .18);
      if (some <= 0) continue;
      c.save(); c.translate(cx, 330); c.scale(lado, 1); c.rotate(.42); c.globalAlpha = some * .9;
      for (let i = 0; i < 4; i++) {
        const comp = [430, 540, 520, 400][i], x = (i - 1.5) * 74, anda = Math.min(1, Math.max(0, rasgo * 1.3 - i * .1));
        if (!anda) continue;
        c.save(); c.beginPath(); c.rect(-400, -comp / 2 - 4, 800, (comp + 8) * anda); c.clip();
        c.beginPath(); c.moveTo(x, -comp / 2); c.quadraticCurveTo(x + 44, 0, x - 18, comp / 2); c.quadraticCurveTo(x + 6, 0, x, -comp / 2);
        c.fillStyle = metal(c, x - 40, -comp / 2, x + 40, comp / 2, volta(t * 2)); c.fill(); c.restore();
      }
      c.restore();
    }
  }

  /* A pantera do logo, com um reflexo que atravessa o metal e os olhos que acendem. */
  let apoio;
  function pantera(c, logo, x, y, alt, t) {
    const larg = alt * logo.width / logo.height;
    apoio ||= document.createElement('canvas');
    apoio.width = logo.width; apoio.height = logo.height;
    const a = apoio.getContext('2d');
    a.drawImage(logo, 0, 0); a.globalCompositeOperation = 'source-atop';
    const vai = -600 + t * (logo.width + 1200), g = a.createLinearGradient(vai - 190, 0, vai + 190, 120);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,245,251,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    a.fillStyle = g; a.fillRect(0, 0, logo.width, logo.height);
    c.drawImage(apoio, x - larg / 2, y - alt / 2, larg, alt);
    const forca = .1 + .3 * (1 - Math.cos(t * TAU * 2)) / 2;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [ox, oy, r] of P.OLHOS) {
      const px = x - larg / 2 + ox * larg, py = y - alt / 2 + oy * alt, raio = r * alt, b = c.createRadialGradient(px, py, 0, px, py, raio);
      b.addColorStop(0, `rgba(255,60,180,${forca})`); b.addColorStop(1, 'rgba(255,31,168,0)'); c.fillStyle = b; c.fillRect(px - raio, py - raio, raio * 2, raio * 2);
    }
    c.restore();
  }
  /* Posição dos olhos no logo, em fração da largura e da altura. */
  P.OLHOS = [[.537, .46, .13], [.815, .493, .1]];

  P.cenas = { LISTA: { limpo: ['Limpo', limpo], fitas: ['Fitas de metal', fitas], garras: ['Garras', garras] }, metal, pantera, suave, volta, TAU };
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Gerador de GIF próprio. O codificador roda em um Worker para a página não travar. */
(function (raiz) {
  'use strict';
  const P = raiz.Panthera = raiz.Panthera || {};

  /* Precisa ser autossuficiente: o texto desta função vira o código do Worker. */
  function codificador() {
    let larg, alt, paleta, mapa, antes, saida, usado;
    const TRANSPARENTE = 255;
    const byte = (b) => { if (usado === saida.length) { const n = new Uint8Array(saida.length * 2); n.set(saida); saida = n; } saida[usado++] = b; };
    const curto = (n) => { byte(n & 255); byte(n >> 8 & 255); };
    const escrever = (s) => { for (const c of s) byte(c.charCodeAt(0)); };

    /* Corte mediano sobre as cores das amostras. */
    function montarPaleta(amostras) {
      const conta = new Map();
      for (const a of amostras) for (let i = 0; i < a.length; i += 12) {
        const k = (a[i] >> 2) << 12 | (a[i + 1] >> 2) << 6 | a[i + 2] >> 2;
        conta.set(k, (conta.get(k) || 0) + 1);
      }
      /* A raiz evita que o preto do fundo tome todas as cores. */
      const cores = [...conta].map(([k, n]) => [(k >> 12) * 255 / 63, (k >> 6 & 63) * 255 / 63, (k & 63) * 255 / 63, Math.sqrt(n)]);
      const caixa = (l) => {
        let canal = 0, faixa = -1, peso = 0;
        for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (const x of l) { if (x[c] < lo) lo = x[c]; if (x[c] > hi) hi = x[c]; } const f = (hi - lo) * [1, 1.2, .8][c]; if (f > faixa) { faixa = f; canal = c; } }
        for (const x of l) peso += x[3];
        return { l, canal, peso, nota: l.length > 1 ? faixa * Math.sqrt(peso) : -1 };
      };
      const caixas = [caixa(cores)];
      while (caixas.length < 255) {
        let m = 0; for (let i = 1; i < caixas.length; i++) if (caixas[i].nota > caixas[m].nota) m = i;
        const b = caixas[m]; if (b.nota <= 0) break;
        b.l.sort((x, y) => x[b.canal] - y[b.canal]);
        let s = 0, corte = 0; while (corte < b.l.length - 1 && s < b.peso / 2) s += b.l[corte++][3];
        caixas.splice(m, 1, caixa(b.l.slice(0, corte)), caixa(b.l.slice(corte)));
      }
      return caixas.map(({ l, peso }) => [0, 1, 2].map((c) => Math.round(l.reduce((a, x) => a + x[c] * x[3], 0) / peso)));
    }
    function perto(r, g, b) {
      const k = (r >> 2) << 12 | (g >> 2) << 6 | b >> 2;
      if (mapa[k] !== 256) return mapa[k];
      let melhor = 0, dist = Infinity;
      for (let i = 0; i < paleta.length; i++) { const p = paleta[i], d = 3 * (r - p[0]) ** 2 + 4 * (g - p[1]) ** 2 + 2 * (b - p[2]) ** 2; if (d < dist) { dist = d; melhor = i; } }
      return mapa[k] = melhor;
    }

    const tabela = new Int32Array(4096 * 256); let geracao = 0;
    function lzw(px) {
      byte(8);
      let onde = usado; byte(0); let bloco = 0, acum = 0, bits = 0, tam = 9, prox = 258; geracao++;
      const sai = (b) => { byte(b); if (++bloco === 255) { saida[onde] = 255; onde = usado; byte(0); bloco = 0; } };
      const cod = (n) => { acum |= n << bits; bits += tam; while (bits >= 8) { sai(acum & 255); acum >>>= 8; bits -= 8; } };
      cod(256);
      let pref = px[0];
      for (let i = 1; i < px.length; i++) {
        const k = pref << 8 | px[i], v = tabela[k];
        if (v >>> 12 === geracao) { pref = v & 4095; continue; }
        cod(pref);
        if (prox < 4096) { tabela[k] = geracao << 12 | prox; if (prox++ === 1 << tam && tam < 12) tam++; }
        else { cod(256); tam = 9; prox = 258; geracao++; }
        pref = px[i];
      }
      cod(pref); cod(257); if (bits > 0) sai(acum & 255);
      saida[onde] = bloco; if (bloco) byte(0);
    }

    return {
      iniciar(l, a, amostras) {
        larg = l; alt = a; saida = new Uint8Array(1 << 20); usado = 0; antes = null;
        paleta = montarPaleta(amostras); mapa = new Uint16Array(1 << 18).fill(256);
        escrever('GIF89a'); curto(l); curto(a); byte(0xf7); byte(0); byte(0);
        for (let i = 0; i < 256; i++) for (let c = 0; c < 3; c++) byte(paleta[i] ? paleta[i][c] : 0);
        byte(0x21); byte(0xff); byte(11); escrever('NETSCAPE2.0'); byte(3); byte(1); curto(0); byte(0);
      },
      quadro(rgba, atraso) {
        const agora = new Uint8Array(larg * alt), px = new Uint8Array(larg * alt);
        const trama = [-2, 1, -1, 1, 2, -1, 1, -2, -1, 1, -2, 1, 1, -1, 2, -1], lim = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
        for (let i = 0, y = 0; y < alt; y++) for (let x = 0; x < larg; x++, i++) {
          /* Diferença que o olho não vê fica como estava, para o arquivo cair. No escuro a margem é menor, senão ficam rastros. */
          if (antes) { const a = paleta[antes[i]]; if (Math.abs(rgba[i * 4] - a[0]) + Math.abs(rgba[i * 4 + 1] - a[1]) + Math.abs(rgba[i * 4 + 2] - a[2]) < (a[0] + a[1] + a[2] < 150 ? 5 : 18)) { agora[i] = antes[i]; px[i] = TRANSPARENTE; continue; } }
          const d = trama[(y & 3) << 2 | x & 3], q = perto(lim(rgba[i * 4] + d), lim(rgba[i * 4 + 1] + d), lim(rgba[i * 4 + 2] + d));
          agora[i] = q; px[i] = antes && antes[i] === q ? TRANSPARENTE : q;
        }
        byte(0x21); byte(0xf9); byte(4); byte(antes ? 5 : 4); curto(atraso); byte(TRANSPARENTE); byte(0);
        byte(0x2c); curto(0); curto(0); curto(larg); curto(alt); byte(0);
        lzw(px); antes = agora;
      },
      terminar() { byte(0x3b); return saida.slice(0, usado); }
    };
  }

  function trabalhador(criar) {
    const g = criar();
    onmessage = ({ data: m }) => {
      if (m.tipo === 'inicio') g.iniciar(m.largura, m.altura, m.amostras.map((b) => new Uint8ClampedArray(b)));
      else if (m.tipo === 'quadro') g.quadro(new Uint8ClampedArray(m.pixels), m.atraso);
      else { const f = g.terminar(); postMessage({ fim: f.buffer }, [f.buffer]); return; }
      postMessage({ pronto: true });
    };
  }

  /* desenhar(contexto, t) pinta um instante; aviso(0..1) informa o andamento. */
  function gerar({ largura, altura, quadros, atraso, desenhar, aviso, sinal }) {
    return new Promise((ok, falha) => {
      const tela = document.createElement('canvas'); tela.width = largura; tela.height = altura;
      const c = tela.getContext('2d', { willReadFrequently: true });
      const pegar = (i) => { desenhar(c, i / quadros); return c.getImageData(0, 0, largura, altura).data.buffer; };
      const url = URL.createObjectURL(new Blob([`(${trabalhador})(${codificador})`], { type: 'text/javascript' }));
      const w = new Worker(url), fechar = () => { w.terminate(); URL.revokeObjectURL(url); };
      sinal?.addEventListener('abort', () => { fechar(); falha(sinal.reason); });
      w.onerror = (e) => { fechar(); falha(new Error(e.message || 'O GIF falhou')); };
      let i = 0;
      w.onmessage = ({ data }) => {
        if (data.fim) { fechar(); return ok(new Blob([data.fim], { type: 'image/gif' })); }
        aviso?.(i / quadros);
        if (i === quadros) return w.postMessage({ tipo: 'fim' });
        const b = pegar(i++); w.postMessage({ tipo: 'quadro', pixels: b, atraso }, [b]);
      };
      const amostras = [0, .25, .5, .75].map((f) => pegar(Math.floor(f * quadros)));
      w.postMessage({ tipo: 'inicio', largura, altura, amostras }, amostras);
    });
  }

  P.gif = { gerar, codificador };
})(typeof globalThis !== 'undefined' ? globalThis : this);

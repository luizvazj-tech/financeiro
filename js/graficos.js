// Gráficos em SVG, desenhados na largura real do contêiner. Textos sempre escapados.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Graficos = {
  fila: new Map(), n: 0,
  por(tipo, dados, alt) { const id = 'g' + ++this.n; this.fila.set(id, { tipo, dados }); return `<div class="graf" data-g="${id}" style="height:${dados.alt || 240}px" role="img" aria-label="${esc(alt)}" tabindex="0"></div>`; },
  limpar() { this.fila.clear(); this.obs?.disconnect(); },
  montar(raiz) { this.obs ??= new ResizeObserver(es => es.forEach(e => this.desenhar(e.target))); raiz.querySelectorAll('[data-g]').forEach(el => this.obs.observe(el)); },
  escala(min, max) { min = Math.min(0, min); max = Math.max(0, max); if (min === max) max = 100; const bruto = (max - min) / 4, p = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].find(k => k * p >= bruto) * p, t = []; for (let v = Math.floor(min / passo) * passo; v < max + passo * .999; v += passo) t.push(Math.round(v)); return t; },
  desenhar(el) {
    const g = this.fila.get(el.dataset.g), W = el.clientWidth, H = el.clientHeight; if (!g || !W || !H) return;
    const d = g.dados, esq = 62, dir = g.tipo === 'linha' ? 14 : 4, topo = 14, base = 26, w = W - esq - dir, h = H - topo - base;
    const vals = g.tipo === 'linha' ? d.pts.map(p => p.valor).concat(d.ref ? [d.ref] : []) : d.series.flatMap(s => s.vals);
    const tk = this.escala(Math.min(...vals), Math.max(...vals)), lo = tk[0], hi = tk.at(-1), y = v => topo + h - (v - lo) / (hi - lo) * h;
    let s = tk.map(v => `<line x1="${esq}" x2="${W - dir}" y1="${y(v)}" y2="${y(v)}" class="${v ? 'grade' : 'eixo'}"/><text x="${esq - 8}" y="${y(v) + 4}" text-anchor="end">${Core.compacto(v)}</text>`).join('');
    const n = g.tipo === 'linha' ? d.pts.length : d.rot.length; let xs, dica;
    if (g.tipo === 'colunas') {
      const faixa = w / n, k = d.series.length, lb = Math.min(24, (faixa * .72 - 2 * (k - 1)) / k), salto = Math.ceil(50 / faixa);
      xs = i => esq + faixa * (i + .5);
      d.rot.forEach((r, i) => {
        d.series.forEach((se, j) => { const v = se.vals[i]; if (!v) return; const x = xs(i) - (k * lb + (k - 1) * 2) / 2 + j * (lb + 2), a = y(0), b = y(v), al = Math.abs(a - b), q = Math.min(4, al, lb / 2), dn = v < 0 ? 1 : -1; s += `<path fill="var(${se.cor})" d="M${x} ${a}V${b - dn * q}Q${x} ${b} ${x + q} ${b}H${x + lb - q}Q${x + lb} ${b} ${x + lb} ${b - dn * q}V${a}Z"/>`; });
        if ((n - 1 - i) % salto === 0) s += `<text x="${Math.min(xs(i), W - 20)}" y="${H - 6}" text-anchor="middle">${esc(r)}</text>`;
      });
      dica = i => `<b>${esc(d.titulos?.[i] || d.rot[i])}</b>` + d.series.map(se => `<span><i style="background:var(${se.cor})"></i>${esc(se.nome)}<em>${Core.brl(se.vals[i])}</em></span>`).join('');
    } else {
      xs = i => esq + (n > 1 ? w * i / (n - 1) : w / 2);
      const cam = d.pts.map((p, i) => (i ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + y(p.valor).toFixed(1)).join('');
      s += `<path d="${cam}L${xs(n - 1)} ${y(0)}L${xs(0)} ${y(0)}Z" fill="var(--s1)" opacity=".1"/><path d="${cam}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round"/>`;
      if (d.ref) s += `<line x1="${esq}" x2="${W - dir}" y1="${y(d.ref)}" y2="${y(d.ref)}" class="ref"/><text x="${esq + 4}" y="${y(d.ref) - 6}" class="halo">${esc(d.refNome)} ${Core.compacto(d.ref)}</text>`;
      let ult = -99; d.pts.forEach((p, i) => { if ((p.data.endsWith('-01')) && xs(i) - ult > 54 && xs(i) < W - 24) { ult = xs(i); s += `<text x="${xs(i)}" y="${H - 6}" text-anchor="middle">${Core.mesCurto(p.data)}</text>`; } });
      const m = d.pts.reduce((a, p, i) => p.valor < d.pts[a].valor ? i : a, 0); s += `<circle cx="${xs(m)}" cy="${y(d.pts[m].valor)}" r="5" class="ponto"/>`;
      dica = i => `<b>${Core.fmtData(d.pts[i].data)}</b><span><i style="background:var(--s1)"></i>Saldo previsto<em>${Core.brl(d.pts[i].valor)}</em></span>` + (d.ref ? `<span>${esc(d.refNome)}<em>${Core.brl(d.ref)}</em></span>` : '');
    }
    el.innerHTML = `<svg width="${W}" height="${H}">${s}<line class="mira" y1="${topo}" y2="${topo + h}" hidden/></svg><div class="dica" hidden></div>`;
    const mira = el.querySelector('.mira'), cx = el.querySelector('.dica');
    const ver = i => { i = Math.max(0, Math.min(n - 1, i)); el.dataset.i = i; const x = xs(i); mira.removeAttribute('hidden'); mira.setAttribute('x1', x); mira.setAttribute('x2', x); cx.innerHTML = dica(i); cx.hidden = false; cx.style.left = Math.max(0, Math.min(W - cx.offsetWidth, x + (x > W / 2 ? -cx.offsetWidth - 10 : 10))) + 'px'; };
    const some = () => { mira.setAttribute('hidden', ''); cx.hidden = true; };
    el.onpointermove = el.onpointerdown = e => { const x = e.clientX - el.getBoundingClientRect().left - esq; ver(g.tipo === 'linha' ? Math.round(x / w * (n - 1)) : Math.floor(x / w * n)); };
    el.onpointerleave = el.onblur = some; el.onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); ver((+el.dataset.i || 0) + k * (g.tipo === 'linha' ? 7 : 1)); } };
  },
  legenda: s => `<p class="leg">${s.map(x => `<span><i style="background:var(${x.cor})"></i>${esc(x.nome)}</span>`).join('')}</p>`,
  // Quanto de um total já foi cumprido: uma linha por pessoa ou item.
  medidores: l => `<div class="barras med">${l.map(x => `<div><span>${esc(x.nome)}</span><b>${Core.brl(x.valor)}</b><u><i style="width:${x.total ? Math.min(100, x.valor / x.total * 100) : 0}%;background:var(--s1)"></i></u><small>${esc(x.nota)}</small></div>`).join('')}</div>`,
  barras(l, max = 8, cor = '--s1') {
    if (!l.length) return '<p class="vz">Sem valores no período.</p>';
    const v = l.length > max ? [...l.slice(0, max - 1), { nome: 'Demais (' + (l.length - max + 1) + ')', valor: Core.soma(l.slice(max - 1), x => x.valor) }] : l, t = Math.max(...v.map(x => x.valor)), tot = Core.soma(l, x => x.valor);
    return `<div class="barras">${v.map(x => `<div title="${Core.fmtPct(Core.pct(x.valor, tot))} do total"><span>${esc(x.nome)}</span><b>${Core.brl(x.valor)}</b><u><i style="width:${x.valor > 0 ? Math.max(.5, x.valor / t * 100) : 0}%;background:var(${cor})"></i></u></div>`).join('')}</div>`;
  }
};

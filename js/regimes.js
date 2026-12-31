// Comparativo anual de regimes tributários com as regras de 2027. Valores em centavos; percentuais em números (10.4 = 10,4%).
(function (raiz) {
  // LC 123/2006, Anexos I a V, na redação da LC 214/2025 para 2027 e 2028: [alíquota nominal %, parcela a deduzir em reais].
  const TETO = [180000, 360000, 720000, 1800000, 3600000, 4800000];
  const ANEXOS = {
    I: [[4, 0], [7.3, 5940], [9.5, 13860], [10.7, 22500], [14.3, 87300], [18.9, 378000]],
    II: [[4.5, 0], [7.8, 5940], [10, 13860], [11.2, 22500], [14.7, 85500], [29.9, 720000]],
    III: [[6, 0], [11.2, 9360], [13.5, 17640], [16, 35640], [21, 125640], [32.9, 648000]],
    IV: [[4.5, 0], [9, 8100], [10.2, 12420], [14, 39780], [22, 183780], [32.9, 828000]],
    V: [[15.5, 0], [18, 4500], [19.5, 9900], [20.5, 17100], [23, 62100], [30.4, 540000]]
  };
  const PADRAO = { anexo: 'R', pIR: 32, pCS: 32, iss: 5, icms: 0, red: 0, rat: 2, terc: 5.8, cbs: 10.4, ibs: 0.1, acr: 20, lim: 500000000 };
  function comparar(i) {
    const R = i.R || 0, F = i.F || 0, P = i.P || 0, E = i.E || 0, T = i.T || 0, K = i.K || 0, a = Math.round, p = (v, q) => a(v * q / 100);
    const fr = R ? (F + P + E) / R * 100 : 0, anexo = i.anexo === 'R' ? (fr >= 28 ? 'III' : 'V') : i.anexo, fgts = p(F, 8), comuns = T + F + P + fgts;
    const fecha = (nome, itens, extra = {}) => { const total = itens.reduce((s, x) => s + x[1], 0); return { nome, itens, total, carga: R ? total / R * 100 : 0, sobra: R - total - comuns, ...extra }; };
    const out = [];
    { const k = TETO.findIndex(t => R <= t * 100), cpp = anexo === 'IV' ? p(F, 20 + i.rat) + p(P, 20) : 0;
      if (k < 0) out.push({ nome: 'Simples Nacional', vedado: 'Receita acima de R$ 4,8 milhões (LC 123/2006, art. 3º, II)' });
      else { const [n, d] = ANEXOS[anexo][k], das = R ? Math.max(0, p(R, n) - d * 100) : 0, fora = k === 5 ? p(R, i.iss + i.icms) : 0; out.push(fecha('Simples Nacional', [['DAS', das], ['ISS e ICMS', fora], ['CBS e IBS, menos créditos', 0], ['INSS patronal', cpp], ['IRPJ', 0], ['CSLL', 0]], { anexo, faixa: k + 1, efetiva: R ? das / R * 100 : 0 })); } }
    // Preço total mantido: a CBS e o IBS estão contidos na receita informada e não incidem sobre ISS e ICMS (LC 214/2025, art. 12, § 2º).
    const t = (i.cbs + i.ibs) / 100, tv = t * (1 - i.red / 100), loc = (i.iss + i.icms) / 100, x = R / (1 + tv * (1 - loc)), deb = a(R - x), cred = Math.min(deb, a(K * t / (1 + t))), cons = deb - cred, local = a(x * loc), cpp = p(F, 20 + i.rat + i.terc) + p(P, 20);
    const base = q => { const n = Math.min(x, i.lim), s = Math.max(0, x - i.lim); return n * q / 100 + s * q * (1 + i.acr / 100) / 100; }, ir = b => a(Math.max(0, b) * .15 + Math.max(0, b - 24000000) * .1), cs = b => a(Math.max(0, b) * .09);
    if (R > 7800000000) out.push({ nome: 'Lucro presumido', vedado: 'Receita acima de R$ 78 milhões (Lei 9.718/1998, art. 13)' });
    else out.push(fecha('Lucro presumido', [['DAS', 0], ['ISS e ICMS', local], ['CBS e IBS, menos créditos', cons], ['INSS patronal', cpp], ['IRPJ', ir(base(i.pIR))], ['CSLL', cs(base(i.pCS))]]));
    const lucro = R - local - cons - cpp - comuns; out.push(fecha('Lucro real', [['DAS', 0], ['ISS e ICMS', local], ['CBS e IBS, menos créditos', cons], ['INSS patronal', cpp], ['IRPJ', ir(lucro)], ['CSLL', cs(lucro)]], { lucro }));
    const ok = out.filter(r => !r.vedado), melhor = ok.reduce((m, r) => r.total < m.total ? r : m);
    return { regimes: out, melhor: melhor.nome, fatorR: fr };
  }
  // Base de doze meses completos anteriores ao mês corrente; com menos histórico, projeta para doze.
  function baseAnual(D, h) {
    const C = raiz.Core || Core, m1 = C.addMes(C.ym(h), -1), m0 = C.addMes(m1, -11), meses = C.meses(m0, m1), tem = m => D.lancamentos.some(l => !l.cancelado && l.tipo !== 'transferencia' && C.ym(l.competencia) === m), pri = meses.findIndex(tem);
    if (pri < 0) return { n: 0, R: 0, F: 0, P: 0, E: 0, T: 0, K: 0 };
    const de = meses[pri] + '-01', ate = C.fimMes(m1), n = 12 - pri, ds = C.porCategoria(D, 'despesa', de, ate).map(x => ({ ...x, g: C.cat(D, x.id).grupo })), s = f => Math.round(C.soma(ds.filter(f), x => x.valor) * 12 / n);
    return { n, de, ate, R: Math.round(C.soma(C.porCategoria(D, 'receita', de, ate).filter(x => C.cat(D, x.id).grupo === 'RB'), x => x.valor) * 12 / n), F: s(x => x.id === 'd-salarios'), P: s(x => x.id === 'prolabore'), E: s(x => x.id === 'd-encargos'),
      T: s(x => !['DED', 'TL'].includes(x.g) && !['d-salarios', 'prolabore', 'd-encargos'].includes(x.id)), K: s(x => ['CD', 'ADM', 'COM'].includes(x.g) && !['d-taxas', 'd-outras', 'prolabore'].includes(x.id)) };
  }
  const Regimes = { ANEXOS, TETO, PADRAO, comparar, baseAnual };
  if (typeof module !== 'undefined') module.exports = Regimes; else raiz.Regimes = Regimes;
})(this);

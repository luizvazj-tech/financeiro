// Regras de negócio puras: sem DOM e sem banco. Valores sempre em centavos (inteiros); datas em 'AAAA-MM-DD'.
(function (raiz) {
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const p2 = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const hoje = () => ymd(new Date());
  const ym = s => (s || '').slice(0, 7);
  const partes = s => s.split('-').map(Number);
  const ultimoDia = (a, m) => new Date(a, m, 0).getDate();
  const fimMes = m => m + '-' + p2(ultimoDia(...partes(m)));
  const addDias = (s, n) => { const [a, m, d] = partes(s); return ymd(new Date(a, m - 1, d + n)); };
  const addMes = (m, n) => { const [a, b] = partes(m); const t = a * 12 + b - 1 + n; return Math.floor(t / 12) + '-' + p2(t % 12 + 1); };
  const noMes = (m, dia) => m + '-' + p2(Math.min(dia, ultimoDia(...partes(m))));
  const addMeses = (s, n) => noMes(addMes(ym(s), n), partes(s)[2]);
  const dias = (a, b) => { const f = s => { const [y, m, d] = partes(s); return Date.UTC(y, m - 1, d); }; return Math.round((f(b) - f(a)) / 864e5); };
  const meses = (de, ate) => { const r = []; for (let m = de; m <= ate; m = addMes(m, 1)) r.push(m); return r; };
  const fmtData = s => s ? s.split('-').reverse().join('/') : '';
  const fmtMes = m => { const [a, b] = partes(m); return MESES[b - 1] + ' de ' + a; };
  const mesCurto = m => { const [a, b] = partes(m); return MESES[b - 1].slice(0, 3) + '/' + String(a).slice(2); };
  const nf = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = c => nf.format((c || 0) / 100);
  const brl = c => (c < 0 ? '-' : '') + 'R$ ' + num(Math.abs(c || 0));
  const compacto = c => { const v = c / 100, a = Math.abs(v), f = (x, s) => String(Math.round(x * 10) / 10).replace('.', ',') + s; return a >= 1e6 ? f(v / 1e6, ' mi') : a >= 1e3 ? f(v / 1e3, ' mil') : f(v, ''); };
  // Aceita 1.234,56 | 1234,56 | 1234.56 | 1.234 (milhar). Devolve centavos ou null.
  function lerBRL(t) {
    let s = String(t ?? '').replace(/R\$|\s/g, ''); if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^-?\d+(\.\d+)?$/.test(s) ? Math.round(Number(s) * 100) : null;
  }
  const lerPct = t => { const s = String(t ?? '').replace('%', '').trim().replace(',', '.'); return s === '' ? null : /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
  const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null;
  const fmtPct = v => v == null ? 'n/d' : String(v).replace('.', ',') + '%';
  const soma = (l, f) => l.reduce((t, x) => t + (f ? f(x) : x), 0);

  const GRUPOS = {
    RB: ['receita', 'Receita bruta'], RF: ['receita', 'Receitas financeiras'],
    DED: ['despesa', 'Tributos sobre o faturamento'], CD: ['despesa', 'Custos diretos'], PES: ['despesa', 'Pessoal e encargos'],
    ADM: ['despesa', 'Administrativas'], COM: ['despesa', 'Comerciais'], DF: ['despesa', 'Despesas financeiras'], TL: ['despesa', 'IRPJ e CSLL'],
    NE: ['ambos', 'Fora do resultado']
  };
  const CATEGORIAS = [
    ['r-servicos', 'Prestação de serviços', 'receita', 'RB'], ['r-contratos', 'Contratos recorrentes', 'receita', 'RB'], ['r-vendas', 'Vendas', 'receita', 'RB'],
    ['r-outras', 'Outras receitas', 'receita', 'RB'], ['r-financeiras', 'Receitas financeiras', 'receita', 'RF'], ['r-emprestimos', 'Empréstimos obtidos', 'receita', 'NE'],
    ['d-tributos', 'Tributos sobre faturamento (DAS, ISS, CBS e IBS)', 'despesa', 'DED'], ['d-materiais', 'Materiais e insumos', 'despesa', 'CD'],
    ['d-terceiros', 'Serviços de terceiros', 'despesa', 'CD'], ['d-salarios', 'Salários e benefícios', 'despesa', 'PES'], ['d-encargos', 'INSS patronal e FGTS', 'despesa', 'PES'],
    ['d-aluguel', 'Aluguel e condomínio', 'despesa', 'ADM'], ['d-consumo', 'Água, energia e internet', 'despesa', 'ADM'], ['d-sistemas', 'Sistemas e assinaturas', 'despesa', 'ADM'],
    ['d-contabil', 'Contabilidade e assessoria', 'despesa', 'ADM'], ['d-taxas', 'Cartórios, taxas e emolumentos', 'despesa', 'ADM'], ['d-outras', 'Outras despesas', 'despesa', 'ADM'],
    ['d-marketing', 'Marketing e vendas', 'despesa', 'COM'], ['d-bancarias', 'Tarifas e juros bancários', 'despesa', 'DF'], ['d-irpj', 'IRPJ e CSLL', 'despesa', 'TL'],
    ['d-retencoes', 'Recolhimento de tributos retidos', 'despesa', 'NE'], ['d-emprestimos', 'Amortização de empréstimos', 'despesa', 'NE']
  ].map(([id, nome, tipo, grupo]) => ({ id, nome, tipo, grupo, ativa: true }));
  const PADRAO = {
    empresa: 'Mallora', cnpj: '', constituicao: '', atividade: '', endereco: '', email: '', telefone: '', nire: '', registro: '', capital: 0, regras: '', regime: '', multa: 0, juros: 0, reserva: 0, pix: '',
    limiteLucros: 5000000, aliqLucros: 10, aliqInss: 11, tetoInss: 0, centros: [], categorias: CATEGORIAS,
    mensagem: 'Prezado(a) {cliente},\n\nInformamos que se encontra em aberto a cobrança referente a {descricao}, com vencimento em {vencimento}, no valor de {valor}.{encargos}\n\n{pix}Caso o pagamento já tenha sido efetuado, pedimos a gentileza de desconsiderar este aviso.\n\nAtenciosamente,\n{empresa}'
  };
  const NATUREZAS = { prolabore: ['Pró-labore', -1], lucros: ['Distribuição de lucros', -1], adiantamento: ['Adiantamento de lucros', -1], mutuo: ['Empréstimo ao sócio', -1], integralizacao: ['Integralização de capital', 1], aporte: ['Aporte na empresa', 1], devolucao: ['Devolução pelo sócio', 1] };
  const PERIODOS = { 1: 'Mensal', 2: 'Bimestral', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' };

  const cat = (D, id) => D.config.categorias.find(c => c.id === id) || { id, nome: 'Sem categoria', grupo: 'ADM' };
  const status = (l, h) => l.cancelado ? 'cancelado' : l.pagamento ? 'pago' : l.vencimento < h ? 'atrasado' : 'aberto';
  const vivos = D => D.lancamentos.filter(l => !l.cancelado);

  // Multa única e juros simples pro rata die sobre o valor original.
  function encargos(l, D, h) {
    const rec = l.recorrenciaId && D.recorrencias.find(r => r.id === l.recorrenciaId);
    const pega = k => rec && rec[k] != null && rec[k] !== '' ? rec[k] : D.config[k] || 0;
    const atraso = Math.max(0, dias(l.vencimento, h));
    const multa = atraso ? Math.round(l.valor * pega('multa') / 100) : 0, juros = Math.round(l.valor * pega('juros') / 100 / 30 * atraso);
    return { atraso, multa, juros, total: l.valor + multa + juros };
  }

  // Todo dinheiro que entrou ou saiu das contas.
  function caixa(D) {
    const r = [];
    for (const l of D.lancamentos) {
      if (l.cancelado || !l.pagamento) continue;
      const v = l.valorPago ?? l.valor;
      if (l.tipo === 'transferencia') { r.push({ data: l.pagamento, valor: -v, conta: l.contaId, tipo: 'transferencia', nome: l.descricao }, { data: l.pagamento, valor: v, conta: l.contaDestino, tipo: 'transferencia', nome: l.descricao }); continue; }
      r.push({ data: l.pagamento, valor: l.tipo === 'receita' ? v : -v, conta: l.contaId, tipo: l.tipo, nome: l.descricao });
    }
    for (const s of D.retiradas) r.push({ data: s.data, valor: NATUREZAS[s.natureza][1] * (s.valor - (s.irrf || 0) - (s.inss || 0)), conta: s.contaId, tipo: 'socios', nome: NATUREZAS[s.natureza][0] });
    for (const i of D.investimentos) for (const m of i.movs || []) if (m.tipo !== 'ajuste') r.push({ data: m.data, valor: m.tipo === 'aporte' ? -m.valor : m.valor, conta: m.contaId, tipo: 'investimentos', nome: i.nome });
    return r;
  }
  function saldos(D, ate) {
    const s = {}; let sem = 0; const porId = {};
    for (const c of D.contas) { porId[c.id] = c; s[c.id] = c.dataSaldo <= ate ? c.saldoInicial || 0 : 0; }
    for (const m of caixa(D)) { if (m.data > ate) continue; const c = porId[m.conta]; if (!c) sem += m.valor; else if (m.data >= c.dataSaldo) s[m.conta] += m.valor; }
    return { contas: s, sem, total: soma(Object.values(s)) + sem };
  }
  function fluxo(D, de, ate) {
    const t = { receita: 0, despesa: 0, socios: 0, investimentos: 0 };
    for (const m of caixa(D)) if (m.data >= de && m.data <= ate && m.tipo !== 'transferencia') t[m.tipo] += m.valor;
    return { ...t, liquido: soma(Object.values(t)) };
  }
  const saldoInv = i => soma(i.movs || [], m => m.tipo === 'resgate' ? -m.valor : m.valor);
  const aplicadoInv = i => soma(i.movs || [], m => m.tipo === 'aporte' ? m.valor : m.tipo === 'resgate' ? -m.valor : 0);
  const ajusteInv = i => soma(i.movs || [], m => m.tipo === 'ajuste' ? m.valor : 0);

  // DRE gerencial por competência. Diferença entre valor pago e valor do título entra no resultado financeiro, na data da baixa.
  function dre(D, de, ate) {
    const g = { RB: 0, RF: 0, DED: 0, CD: 0, PES: 0, ADM: 0, COM: 0, DF: 0, TL: 0 }, dentro = d => d >= de && d <= ate;
    let baixas = 0, prolabore = 0, lucros = 0, rend = 0, bens = 0;
    for (const l of vivos(D)) {
      if (l.tipo === 'transferencia') continue;
      const gr = cat(D, l.categoria).grupo; if (gr === 'NE') continue;
      if (dentro(l.competencia)) g[gr] += l.valor;
      if (l.pagamento && dentro(l.pagamento)) baixas += ((l.valorPago ?? l.valor) - l.valor) * (l.tipo === 'receita' ? 1 : -1);
    }
    for (const s of D.retiradas) {
      if (s.natureza === 'prolabore' && dentro(s.competencia || s.data)) prolabore += s.valor;
      if ((s.natureza === 'lucros' || s.natureza === 'adiantamento') && dentro(s.data)) lucros += s.valor;
    }
    for (const i of D.investimentos) for (const m of i.movs || []) if (m.tipo === 'ajuste' && dentro(m.data)) { if (i.tipo === 'imobilizado') bens += m.valor; else rend += m.valor; }
    const liquida = g.RB - g.DED, bruto = liquida - g.CD, oper = bruto - g.PES - prolabore - g.ADM - g.COM + bens, fin = g.RF + rend + baixas - g.DF, antes = oper + fin, liquido = antes - g.TL;
    const linhas = [['Receita bruta', g.RB], ['Tributos sobre o faturamento', -g.DED], ['Receita líquida', liquida, 1], ['Custos diretos', -g.CD], ['Lucro bruto', bruto, 1],
      ['Pessoal e encargos', -g.PES], ['Pró-labore', -prolabore], ['Despesas administrativas', -g.ADM], ['Despesas comerciais', -g.COM], ['Depreciação e ajuste de bens', bens], ['Resultado operacional', oper, 1],
      ['Receitas financeiras e rendimentos', g.RF + rend], ['Juros, multas e descontos nas baixas', baixas], ['Despesas financeiras', -g.DF], ['Resultado antes de IRPJ e CSLL', antes, 1], ['IRPJ e CSLL', -g.TL], ['Resultado líquido', liquido, 1]];
    return { linhas, receita: g.RB, despesas: g.RB - liquido, liquido, lucros, prolabore };
  }
  function porCategoria(D, tipo, de, ate) {
    const m = {};
    for (const l of vivos(D)) if (l.tipo === tipo && l.competencia >= de && l.competencia <= ate) { const c = cat(D, l.categoria); if (c.grupo !== 'NE') m[c.id] = (m[c.id] || 0) + l.valor; }
    const r = Object.entries(m).map(([id, valor]) => ({ id, nome: cat(D, id).nome, valor }));
    if (tipo === 'despesa') { const p = dre(D, de, ate).prolabore; if (p) r.push({ id: 'prolabore', nome: 'Pró-labore', valor: p }); }
    return r.sort((a, b) => b.valor - a.valor);
  }
  function porChave(D, tipo, chave, nome, de, ate) {
    const m = {};
    for (const l of vivos(D)) if (l.tipo === tipo && l.competencia >= de && l.competencia <= ate && cat(D, l.categoria).grupo !== 'NE') { const k = l[chave] || ''; m[k] = (m[k] || 0) + l.valor; }
    return Object.entries(m).map(([id, valor]) => ({ id, nome: nome(id), valor })).sort((a, b) => b.valor - a.valor);
  }
  // Datas de vencimento de uma recorrência entre dois meses. O id é fixo: gerar duas vezes não duplica.
  function ocorrencias(r, de, ate) {
    const out = []; if (!r.inicio) return out;
    for (let m = ym(r.inicio), n = 0; m <= ate && n < 600; m = addMes(m, +r.periodo || 1), n++) {
      const v = noMes(m, +r.dia || partes(r.inicio)[2]);
      if (m < de || v < r.inicio || (r.fim && v > r.fim)) continue;
      out.push({ id: r.id + '_' + m, vencimento: v, rec: r });
    }
    return out;
  }
  function pendentes(D, ate) {
    const tem = new Set(D.lancamentos.map(l => l.id));
    return D.recorrencias.filter(r => r.ativa !== false).flatMap(r => ocorrencias(r, '0000-00', ate)).filter(o => !tem.has(o.id)).sort((a, b) => a.vencimento < b.vencimento ? -1 : 1);
  }
  const deRecorrencia = o => ({ tipo: o.rec.tipo, descricao: o.rec.descricao, contatoId: o.rec.contatoId || '', categoria: o.rec.categoria, contaId: o.rec.contaId || '', centro: o.rec.centro || '', valor: o.rec.valor, competencia: ym(o.vencimento) + '-01', vencimento: o.vencimento, pagamento: '', recorrenciaId: o.rec.id });
  // Projeção prudente: despesas vencidas saem hoje; receitas vencidas não são contadas.
  function projecao(D, h, nMeses) {
    const ate = fimMes(addMes(ym(h), nMeses)), ev = {}; const poe = (d, v) => { ev[d] = (ev[d] || 0) + v; };
    for (const l of vivos(D)) { if (l.pagamento || l.tipo === 'transferencia' || l.vencimento > ate) continue; if (l.tipo === 'despesa') poe(l.vencimento < h ? h : l.vencimento, -l.valor); else if (l.vencimento >= h) poe(l.vencimento, l.valor); }
    for (const o of pendentes(D, ym(ate))) if (o.vencimento >= h) poe(o.vencimento, o.rec.tipo === 'receita' ? o.rec.valor : -o.rec.valor);
    for (const m of caixa(D)) if (m.data > h && m.data <= ate) poe(m.data, m.valor);
    let s = saldos(D, h).total; const pts = [];
    for (let d = h; d <= ate; d = addDias(d, 1)) { s += ev[d] || 0; pts.push({ data: d, valor: s }); }
    return { pts, menor: pts.reduce((a, b) => b.valor < a.valor ? b : a) };
  }
  function aging(D, h, tipo) {
    const f = [['A vencer', 0, 0], ['1 a 30 dias', 0, 0], ['31 a 60 dias', 0, 0], ['61 a 90 dias', 0, 0], ['Acima de 90 dias', 0, 0]];
    for (const l of vivos(D)) { if (l.tipo !== tipo || l.pagamento) continue; const d = dias(l.vencimento, h), k = d <= 0 ? 0 : d <= 30 ? 1 : d <= 60 ? 2 : d <= 90 ? 3 : 4; f[k][1] += l.valor; f[k][2]++; }
    return f.map(([nome, valor, n]) => ({ nome, valor, n }));
  }
  // Lei 9.250/1995, art. 6º-A (Lei 15.270/2025): passa do limite no mês => alíquota sobre o total do mês, recalculada a cada pagamento.
  function retencaoLucros(D, socioId, data, valor, ignorar) {
    const mes = D.retiradas.filter(s => s.id !== ignorar && s.socioId === socioId && ym(s.data) === ym(data) && (s.natureza === 'lucros' || s.natureza === 'adiantamento') && !s.ate2025);
    const total = soma(mes, s => s.valor) + valor, retido = soma(mes, s => s.irrf || 0), incide = total > D.config.limiteLucros;
    return { total, retido, incide, irrf: incide ? Math.max(0, Math.round(total * D.config.aliqLucros / 100) - retido) : 0 };
  }
  // Capital do sócio: subscrito, efetivamente pago (cadastro e movimentações) e saldo devido. O que o ato apenas declara fica em s.declarado.
  function capital(D, s) { const pago = (s.integralizado || 0) + soma(D.retiradas.filter(r => r.socioId === s.id && r.natureza === 'integralizacao'), r => r.valor); return { subscrito: s.subscrito || 0, pago, saldo: Math.max(0, (s.subscrito || 0) - pago) }; }
  // Passa a tratar como só declarado o capital que o ato diz integralizado, mas ninguém pagou. Registros já corrigidos não são tocados.
  function capitalDeclarado(D, ids) {
    const o = [], decl = {}, troca = x => { if (x?.integralizado == null) return x; const { integralizado, ...r } = x; return { ...r, declarado: integralizado }; };
    for (const d of D.documentos) if (d.efeitos?.socios) {
      const l = d.efeitos.socios.map(x => ({ ...x, de: troca(x.de), para: troca(x.para) })); for (const x of l) if (d.efeitos.aplicado || decl[x.id] == null) decl[x.id] = x[d.efeitos.aplicado ? 'para' : 'de']?.declarado;
      if (d.efeitos.socios.some(x => x.de?.integralizado != null || x.para?.integralizado != null)) o.push({ col: 'documentos', id: d.id, dado: { ...d, efeitos: { ...d.efeitos, socios: l } } });
    }
    for (const s of D.socios) if (ids.includes(s.id) && s.declarado == null) o.push({ col: 'socios', id: s.id, dado: { ...s, integralizado: 0, declarado: decl[s.id] ?? s.integralizado ?? 0 } });
    return o;
  }
  // Prévia dos dados com as operações aplicadas, sem gravar.
  function comOps(D, ops) { const r = { ...D }; for (const o of ops) if (o.col === 'config') r.config = { ...r.config, ...o.dado }; else r[o.col] = [...r[o.col].filter(x => x.id !== o.id), ...(o.dado ? [{ ...o.dado, id: o.id }] : [])]; return r; }
  // Efeitos societários de um documento: gravam-se no registro (campo "para") e voltam atrás se o registro for desmarcado (campo "de").
  function efeitosDoc(D, doc, registrado) {
    // efeitos.antecipado: por decisão do usuário, os valores do ato já constam dos cadastros antes do registro.
    const e = doc.efeitos; registrado = registrado || !!e?.antecipado; if (!e || !!e.aplicado === registrado) return { ops: [], doc };
    const lado = registrado ? 'para' : 'de', o = (e.socios || []).map(x => { const s = D.socios.find(y => y.id === x.id); if (!s) throw Error('Um dos sócios previstos neste documento não está mais cadastrado.'); return { col: 'socios', id: s.id, dado: { ...s, ...x[lado] } }; });
    // Texto das regras editado pelo usuário é preservado.
    if (e.regras && D.config.regras === e.regras[registrado ? 'de' : 'para']) o.push({ col: 'config', id: 'geral', dado: { ...D.config, regras: e.regras[lado] } });
    return { ops: o, doc: { ...doc, efeitos: { ...e, aplicado: registrado } } };
  }
  function dividir(total, n) { const b = Math.floor(total / n), r = total - b * n; return Array.from({ length: n }, (_, i) => b + (i < r ? 1 : 0)); }

  const Core = { MESES, GRUPOS, PADRAO, NATUREZAS, PERIODOS, hoje, ym, partes, fimMes, addDias, addMes, addMeses, noMes, dias, meses, fmtData, fmtMes, mesCurto, num, brl, compacto, lerBRL, lerPct, pct, fmtPct, soma, cat, status, vivos, encargos, caixa, saldos, fluxo, saldoInv, aplicadoInv, ajusteInv, dre, porCategoria, porChave, ocorrencias, pendentes, deRecorrencia, projecao, aging, retencaoLucros, capital, capitalDeclarado, comOps, efeitosDoc, dividir };
  if (typeof module !== 'undefined') module.exports = Core; else raiz.Core = Core;
})(this);

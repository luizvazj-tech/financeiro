// Leitura de OFX, CNAB 240, CNAB 400 e CSV de extrato, e conciliação com os lançamentos. Lógica pura, sem tela.
(function (raiz) {
  const Core = raiz.Core || (typeof require !== 'undefined' ? require('./core.js') : null);
  // Como cada banco entrega os arquivos: [nome, prefixos do nome do arquivo, extensões, observação].
  const BANCOS = {
    1: ['Banco do Brasil', 'CBR (cobrança), IED (extrato e pagamentos)', '.ret, .txt', 'Pode vir compactado em .zip.'],
    341: ['Itaú', 'CN (cobrança), RE ou PG (pagamentos)', '.ret, .txt', 'Extrato costuma vir em .ofx.'],
    237: ['Bradesco', 'CB (cobrança), PG (pagamentos)', '.ret, .txt', 'Nome no padrão CBDDMMXX.RET.'],
    104: ['Caixa Econômica Federal', 'R ou RET', '.ret, .txt', 'Cobrança começa com R.'],
    33: ['Santander', 'COB, RET ou T', '.txt, .ret', 'Por VAN, pode ter prefixo numérico.'],
    748: ['Sicredi', 'Código do beneficiário e DDMM', '.crt, .ret, .txt', '.crt é a extensão própria da cooperativa.'],
    756: ['Sicoob', 'CBR ou RET', '.ret, .txt', 'Usa sobretudo o CNAB 240.'],
    422: ['Banco Safra', 'RET ou CB', '.ret, .txt', ''],
    41: ['Banrisul', 'RET ou convênio', '.ret, .txt', 'Usa muito o CNAB 400.'],
    77: ['Banco Inter', 'CI ou RET', '.ret, .txt', 'Extrato da conta PJ em .ofx.'],
    336: ['C6 Bank', 'CB ou RET', '.ret, .txt', 'Retorno no dia útil seguinte.'],
    208: ['BTG Pactual', 'RET_ ou CNAB', '.ret, .txt', 'Extrato também em .ofx.'],
    707: ['Banco Daycoval', 'CB ou RET', '.ret, .txt', 'Cobrança e cessão de recebíveis.'],
    260: ['Nubank', 'Não usa CNAB', '.ofx, .csv', 'Extrato em OFX ou CSV.'],
    403: ['Cora', 'Não padronizado', '.ofx, .csv', 'No app ou no Cora Web, exporte o extrato em OFX.'],
    136: ['Unicred', 'RET ou código', '.ret, .txt', '']
  };
  const banco = c => BANCOS[c]?.[0] || (c ? 'Banco ' + String(c).padStart(3, '0') : '');
  // Retorno de cobrança em CNAB 400. Posições (de, até), a partir de 1, conforme os manuais dos bancos. O leiaute não é uniforme entre eles.
  const BASE = { tipos: '1', oc: [109, 110], data: [111, 116], seu: [117, 126], nosso: [127, 134], venc: [147, 152], titulo: [153, 165], tarifa: [176, 188], abat: [228, 240], desc: [241, 253], pago: [254, 266], juros: [267, 279], outros: [280, 292], cred: [296, 301], liq: ['06', '07', '08', '15', '17'] };
  const L400 = {
    1: { tipos: '17', nosso: [64, 80], cred: [176, 181], tarifa: [182, 188], outros: null, liquido: [306, 318], liq: ['05', '06', '07', '08', '15'] },
    33: { nome: [302, 337], liq: ['06', '07', '08', '17'] },
    41: { nosso: [127, 146], liq: ['06', '07', '08', '15'] },
    77: { oc: [90, 91], data: [92, 97], seu: [98, 107], nosso: [108, 118], venc: [119, 124], titulo: [125, 137], pago: [160, 172], cred: [173, 178], nome: [182, 221], tarifa: null, abat: null, desc: null, juros: null, outros: null, liq: ['06'] },
    104: { nosso: [57, 73], cred: [294, 299], liq: ['21', '22', '35'] },
    136: { nosso: [46, 62], seu: [280, 305], cred: [176, 181], tarifa: [182, 188], outros: null, liquido: [306, 318], liq: ['01', '06'] },
    237: { nosso: [71, 82], liq: ['06', '15', '17'] },
    336: { nosso: [63, 73], liq: ['06', '07', '08', '75'] },
    341: { nome: [325, 354], liq: ['06', '07', '08'] },
    422: { nosso: [127, 135], liq: ['06', '15', '41', '50'] },
    707: { cred: null, liq: ['06', '08'] },
    748: { nosso: [48, 62], cred: [329, 336], liq: ['06', '15', '17'] }
  };

  const erro = t => { throw Error(t); };
  const num = s => /^\d+$/.test(s = s.trim()) ? +s : 0;
  const valida = d => { const [a, m, x] = d.split('-').map(Number), t = new Date(Date.UTC(a, m - 1, x)); return a > 1990 && t.getUTCMonth() === m - 1 && t.getUTCDate() === x ? d : ''; };
  const d8 = s => /^\d{8}$/.test(s) && +s ? valida(s.slice(4) + '-' + s.slice(2, 4) + '-' + s.slice(0, 2)) : '';
  const a8 = s => /^\d{8}/.test(s) && +s.slice(0, 8) ? valida(s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8)) : '';
  const d6 = s => /^\d{6}$/.test(s) && +s ? valida('20' + s.slice(4) + '-' + s.slice(2, 4) + '-' + s.slice(0, 2)) : '';
  const limpa = s => s.replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const semZeros = s => String(s || '').replace(/[^0-9a-z]/gi, '').replace(/^0+/, '').toUpperCase();
  function texto(bytes) { try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\ufeff/, ''); } catch { return new TextDecoder('windows-1252').decode(bytes); } }
  // Valores de extrato: aceita 1234.56, -1234,56 e 1.234,56.
  function valor(t) {
    let s = String(t ?? '').replace(/[R$\s+]/g, ''); const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (v > p) s = s.replace(/\./g, '').replace(',', '.'); else if (v >= 0) s = s.replace(/,/g, '');
    return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Math.round(Number(s) * 100) : null;
  }

  function ofx(t) {
    const ent = s => s.replace(/&(lt|gt|amp|nbsp|quot|apos|#\d+);/g, (m, e) => ({ lt: '<', gt: '>', amp: '&', nbsp: ' ', quot: '"', apos: "'" }[e] ?? String.fromCodePoint(Math.min(+e.slice(1), 0x10ffff))));
    const tag = (b, n) => limpa(ent((new RegExp('<' + n + '>([^<\\r\\n]*)', 'i').exec(b) || ['', ''])[1]));
    if (/<CCSTMTRS>/i.test(t)) erro('Este OFX é de fatura de cartão de crédito. Importe o extrato da conta corrente.');
    const ext = t.split(/<STMTRS>/i).slice(1); if (!ext.length) erro('O arquivo OFX não contém extrato de conta corrente.');
    return ext.map(b => {
      const cab = b.split(/<BANKTRANLIST>/i)[0], cod = +tag(cab, 'BANKID').replace(/\D/g, '') || 0, itens = []; let ruins = 0;
      for (const x of b.split(/<STMTTRN>/i).slice(1)) {
        const c = x.split(/<\/STMTTRN>|<\/BANKTRANLIST>|<LEDGERBAL>/i)[0]; let v = valor(tag(c, 'TRNAMT')); const data = a8(tag(c, 'DTPOSTED')), tp = tag(c, 'TRNTYPE').toUpperCase();
        if (v == null || !data) { ruins++; continue; } if (!v) continue; if (tp === 'DEBIT' && v > 0) v = -v;
        const n = tag(c, 'NAME'), m = tag(c, 'MEMO'), doc = tag(c, 'CHECKNUM') || tag(c, 'REFNUM');
        itens.push({ tipo: 'extrato', data, valor: v, descricao: (n && m && !m.includes(n) ? n + ' ' + m : m || n) || 'Movimento sem descrição', documento: doc, id: tag(c, 'FITID') });
      }
      const sb = (b.split(/<LEDGERBAL>/i)[1] || '').split(/<\/LEDGERBAL>|<AVAILBAL>/i)[0], sv = valor(tag(sb, 'BALAMT')), sd = a8(tag(sb, 'DTASOF'));
      return { formato: 'OFX', cod, agencia: tag(cab, 'BRANCHID'), conta: tag(cab, 'ACCTID'), itens, saldo: sv != null && sd ? { data: sd, valor: sv } : null, avisos: ruins ? [ruins + ' movimento(s) com data ou valor ilegível foram desprezados.'] : [], outros: 0 };
    });
  }

  function linhas(t) {
    let l = t.replace(/\u001a/g, '').split(/\r\n|\n|\r/).filter(x => x.trim());
    if (l.length === 1 && l[0].length > 400) { const n = l[0].length % 400 === 0 && l[0][0] === '0' && /^[12]/.test(l[0][1]) ? 400 : 240; l = l[0].match(new RegExp('.{1,' + n + '}', 'g')); }
    return l;
  }
  function cnab240(l) {
    const p = (s, a, b) => s.slice(a - 1, b), h = l[0], cod = num(p(h, 1, 3)), r = [];
    if (p(h, 143, 143) === '1') erro('Este é um arquivo de remessa, enviado ao banco. Importe o arquivo de retorno ou o extrato.');
    const novo = tipo => { let x = r.find(y => y.tipo === tipo); if (!x) r.push(x = { formato: 'CNAB 240', tipo, cod, agencia: semZeros(p(h, 53, 57)), conta: semZeros(p(h, 59, 71)), itens: [], saldo: null, avisos: [], outros: 0 }); return x; };
    let T = null, ini = null, lote = [], contas = new Set(); const sinal = c => c === 'D' ? -1 : 1;
    for (const s of l.slice(1)) {
      const tr = s[7];
      if (tr === '1') { ini = p(s, 10, 11) === '04' ? { v: num(p(s, 151, 168)) * sinal(p(s, 169, 169)), ok: !!d8(p(s, 143, 150)) } : null; lote = []; if (ini) { const x = novo('extrato'); x.agencia = semZeros(p(s, 53, 57)); x.conta = semZeros(p(s, 59, 72)); contas.add(x.conta); } continue; }
      if (tr === '5' && ini) {
        const x = novo('extrato'), d = d8(p(s, 143, 150)), v = num(p(s, 151, 168)) * sinal(p(s, 169, 169)); if (d) x.saldo = { data: d, valor: v };
        if (d && ini.ok && ini.v + lote.reduce((t, i) => t + i.valor, 0) !== v) x.avisos.push('A soma dos movimentos não coincide com a diferença entre o saldo inicial e o final informados pelo banco. Confira o extrato.'); ini = null; continue;
      }
      if (tr !== '3') continue; const g = s[13], oc = p(s, 231, 240).match(/../g) || [], feito = oc.includes('00') || oc.includes('03');
      if (g === 'E') {
        const x = novo('extrato'), data = d8(p(s, 143, 150)), v = num(p(s, 151, 168)); if (!data || !v) { x.outros++; continue; } if (cod === 341 && s[14] === '5') { x.outros++; continue; }
        const i = { tipo: 'extrato', data, valor: v * sinal(p(s, 169, 169)), descricao: limpa(p(s, 177, 201)) || 'Movimento sem descrição', documento: limpa(p(s, 202, 240)), id: '' }; lote.push(i); x.itens.push(i);
      } else if (g === 'T') T = s;
      else if (g === 'U') {
        const x = novo('cobranca'), t = T; T = null; if (!t) { x.outros++; continue; } const mov = p(s, 16, 17), pago = num(p(s, 78, 92));
        if (!['06', '17'].includes(mov) || !pago) { x.outros++; continue; }
        x.itens.push({ tipo: 'cobranca', data: d8(p(s, 146, 153)) || d8(p(s, 138, 145)), valor: pago, liquido: num(p(s, 93, 107)), titulo: num(p(t, 82, 96)), tarifa: num(p(t, 199, 213)), juros: num(p(s, 18, 32)), vencimento: d8(p(t, 74, 81)), documento: limpa(p(t, 59, 73)), nosso: limpa(p(t, 38, 57)), nome: limpa(p(t, 149, 188)) });
      } else if ('AJON'.includes(g)) {
        if (g === 'J' && !/^\d{44}$/.test(p(s, 18, 61))) continue; const x = novo('pagamento'); if (!feito) { x.outros++; continue; }
        const [nome, doc, data, v, venc] = g === 'A' ? [p(s, 44, 73), p(s, 74, 93), d8(p(s, 155, 162)) || d8(p(s, 94, 101)), num(p(s, 163, 177)) || num(p(s, 120, 134)), ''] : g === 'J' ? [p(s, 62, 91), p(s, 183, 202), d8(p(s, 145, 152)), num(p(s, 153, 167)), d8(p(s, 92, 99))] : g === 'O' ? [p(s, 62, 91), p(s, 123, 142), d8(p(s, 100, 107)), num(p(s, 108, 122)), d8(p(s, 92, 99))] : ['Tributo ' + p(s, 58, 87), p(s, 18, 37), d8(p(s, 88, 95)), num(p(s, 96, 110)), ''];
        if (!data || !v) { x.outros++; continue; } x.itens.push({ tipo: 'pagamento', data, valor: -v, descricao: limpa(nome) || 'Pagamento', documento: limpa(doc), vencimento: venc });
      }
    }
    if (contas.size > 1) erro('O arquivo reúne extratos de mais de uma conta. Exporte um arquivo por conta.');
    if (!r.length) erro('Não há extrato, liquidação de cobrança nem pagamento neste arquivo CNAB 240.'); return r;
  }
  function cnab400(l) {
    const p = (s, f) => f ? s.slice(f[0] - 1, f[1]) : '', h = l[0]; if (h[1] === '1') erro('Este é um arquivo de remessa, enviado ao banco. Importe o arquivo de retorno.');
    if (h[1] !== '2') erro('O arquivo tem linhas de 400 posições, mas não é um retorno de cobrança reconhecido.');
    const cod = num(p(h, [77, 79])), f = { ...BASE, ...L400[cod] }, r = { formato: 'CNAB 400', tipo: 'cobranca', cod, agencia: '', conta: '', itens: [], saldo: null, avisos: [], outros: 0 };
    if (!L400[cod]) r.avisos.push('Não localizei o manual do CNAB 400 deste banco. Usei as posições mais comuns: confira os valores antes de importar.');
    for (const s of l.slice(1)) {
      if (!f.tipos.includes(s[0])) continue; const v = k => num(p(s, f[k])), oc = p(s, f.oc); let pago = v('pago');
      if (!f.liq.includes(oc) || !pago) { r.outros++; continue; }
      // Alguns bancos informam o principal sem os acréscimos, ou já sem a tarifa. O valor pago é recomposto quando a conta fecha.
      const princ = v('titulo') - v('abat') - v('desc'), acr = v('juros') + v('outros'), tar = v('tarifa'); let liquido = v('liquido');
      if (acr && pago === princ) pago += acr; else if (tar && pago === princ + acr - tar) { liquido = pago; pago += tar; }
      const c = p(s, f.cred), data = (cod === 748 ? a8(c) : d6(c)) || d6(p(s, f.data)); if (!data) { r.outros++; continue; }
      r.itens.push({ tipo: 'cobranca', data, valor: pago, liquido, titulo: v('titulo'), tarifa: tar, juros: acr, vencimento: d6(p(s, f.venc)), documento: limpa(p(s, f.seu)), nosso: limpa(p(s, f.nosso)), nome: limpa(p(s, f.nome)) });
    }
    if (!r.itens.length && !r.outros) erro('Não há títulos neste arquivo CNAB 400.'); return [r];
  }
  function csv(t) {
    const l = t.split(/\r\n|\n|\r/).filter(x => x.trim()), sep = (l[0].match(/;/g) || []).length > (l[0].match(/,/g) || []).length ? ';' : ',';
    const campos = s => { const r = []; let c = '', q = false; for (let i = 0; i < s.length; i++) { const x = s[i]; if (q) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === sep) { r.push(c); c = ''; } else c += x; } return r.concat(c); };
    const cab = campos(l[0]).map(x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()), col = re => cab.findIndex(x => re.test(x)), iD = col(/^data/), iV = col(/^valor/), iT = col(/^(descricao|historico|lancamento)/), iI = col(/^identificador/), iP = col(/^identificacao/), iC = col(/^tipo/), iX = iT < 0 ? col(/^transacao/) : iT, desc = c => limpa([c[iX], iT < 0 ? c[iP] : ''].filter(Boolean).join(' '));
    if (iD < 0 || iV < 0 || iX < 0) erro('O CSV precisa ter as colunas Data, Valor e Descrição.');
    const itens = []; let ruins = 0; for (const s of l.slice(1)) { const c = campos(s), m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(c[iD]?.trim()), data = m ? d8(m[1] + m[2] + m[3]) : a8((c[iD] || '').replace(/-/g, '').trim()), b = valor(c[iV]), v = b > 0 && /^d[eé]b/i.test((c[iC] || '').trim()) ? -b : b; if (!data || v == null) { ruins++; continue; } if (v) itens.push({ tipo: 'extrato', data, valor: v, descricao: desc(c) || 'Movimento sem descrição', documento: '', id: iI < 0 ? '' : limpa(c[iI] || '') }); }
    return [{ formato: 'CSV', cod: iI >= 0 && cab.length === 4 ? 260 : iT < 0 && iP >= 0 ? 403 : 0, agencia: '', conta: '', itens, saldo: null, avisos: ruins ? [ruins + ' linha(s) sem data ou valor válido foram desprezadas.'] : [], outros: 0 }];
  }
  // Extrai os arquivos de um .zip (sem compressão ou deflate).
  async function zip(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let f = b.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--; if (f < 0) erro('O arquivo .zip está danificado.');
    const n = v.getUint16(f + 10, true), r = []; let c = v.getUint32(f + 16, true), tot = 0;
    for (let i = 0; i < n; i++) {
      if (v.getUint32(c, true) !== 0x02014b50) erro('O arquivo .zip está danificado.');
      const modo = v.getUint16(c + 10, true), tam = v.getUint32(c + 20, true), nl = v.getUint16(c + 28, true), nome = texto(b.subarray(c + 46, c + 46 + nl)), o = v.getUint32(c + 42, true), cifra = v.getUint16(c + 8, true) & 1; c += 46 + nl + v.getUint16(c + 30, true) + v.getUint16(c + 32, true);
      if (nome.endsWith('/') || /(^|\/)(\.|__MACOSX)/.test(nome)) continue; if (cifra) erro('O arquivo .zip tem senha. Extraia o conteúdo e importe o arquivo de dentro.'); if (modo !== 0 && modo !== 8) erro('Compressão não reconhecida. Extraia o .zip e importe o arquivo de dentro.');
      const ini = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), d = b.subarray(ini, ini + tam); let x = d;
      if (modo === 8) { const p = [], le = new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); for (; ;) { const { done, value } = await le.read(); if (done) break; tot += value.length; if (tot > 5e7) erro('O conteúdo do .zip é grande demais.'); p.push(value); } x = new Uint8Array(await new Blob(p).arrayBuffer()); }
      r.push({ nome: nome.split('/').pop(), bytes: x });
    }
    return r;
  }
  function lerTexto(t, nome) {
    if (/<OFX>/i.test(t)) return ofx(t);
    const l = linhas(t); if (!l.length) erro('O arquivo está vazio.'); const m = Math.max(...l.map(x => x.trimEnd().length));
    if (/^\d{3}0{4}0/.test(l[0]) && m <= 240 && m > 150) return cnab240(l);
    if (/^0[12]/.test(l[0]) && m > 240 && m <= 400) return cnab400(l);
    if (/\.csv$/i.test(nome) || /^"?data"?[;,]/i.test(l[0])) return csv(t);
    return erro('Formato não reconhecido. Use OFX, CNAB 240, CNAB 400 ou CSV de extrato.');
  }
  // Lê um arquivo e devolve um só conjunto de movimentos, com chave que impede importar duas vezes.
  async function ler(bytes, nome) {
    const arqs = bytes[0] === 0x50 && bytes[1] === 0x4b ? await zip(bytes) : [{ nome, bytes }]; if (!arqs.length) erro('O .zip está vazio.');
    const p = arqs.flatMap(a => { try { return lerTexto(texto(a.bytes), a.nome); } catch (e) { throw Error(arqs.length > 1 ? a.nome + ': ' + e.message : e.message); } });
    if (new Set(p.map(x => x.cod + '|' + x.conta).filter(x => !x.endsWith('|'))).size > 1) erro('Há movimentos de mais de uma conta. Importe um arquivo por conta.');
    const r = { nome, formatos: [...new Set(p.map(x => x.formato))], cod: p.find(x => x.cod)?.cod || (/\.crt$/i.test(nome) ? 748 : 0), agencia: p.find(x => x.agencia)?.agencia || '', conta: p.find(x => x.conta)?.conta || '', saldo: p.map(x => x.saldo).filter(Boolean).sort((a, b) => a.data < b.data ? 1 : -1)[0] || null, avisos: [...new Set(p.flatMap(x => x.avisos))], outros: Core.soma(p, x => x.outros), itens: [] };
    const vistos = {};
    for (const x of p) for (const i of x.itens) {
      const fam = i.tipo === 'cobranca' ? 'cob' : i.tipo === 'pagamento' ? 'pag' : x.formato === 'OFX' ? 'ofx' : x.formato === 'CSV' ? 'csv' : 'ext';
      const b = [fam, i.data, i.valor, i.tipo === 'cobranca' ? semZeros(i.nosso) + '/' + semZeros(i.documento) : i.id || semZeros(i.documento) + '/' + semZeros(i.descricao)].join('|'), n = vistos[b] = (vistos[b] || 0) + 1;
      r.itens.push({ ...i, chave: b + (n > 1 ? '|' + n : ''), descricao: i.descricao || 'Boleto ' + (i.documento || i.nosso) + (i.nome ? ', ' + i.nome : '') });
    }
    r.itens.sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0);
    // Tarifas do retorno: uma linha por dia. Só entram por padrão quando o banco as descontou do valor creditado.
    const tar = {}; for (const i of r.itens) if (i.tarifa) { const t = tar[i.data] ??= { v: 0, d: true }; t.v += i.tarifa; if (!(i.liquido && i.valor - i.liquido === i.tarifa)) t.d = false; }
    for (const [data, t] of Object.entries(tar)) r.itens.push({ tipo: 'tarifa', data, valor: -t.v, descontada: t.d, descricao: 'Tarifas de cobrança do retorno', documento: '', chave: ['tar', data, t.v, semZeros(r.itens.find(i => i.data === data && i.tarifa).nosso)].join('|') });
    return r;
  }

  const padrao = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const REGRAS = [[/tarifa|\btar\b|cesta|manutencao de conta|\biof\b|juros|encargo/, 'd-bancarias', 'despesa'], [/simples nacional|\bdas\b/, 'd-tributos', 'despesa'], [/\bfgts\b|\binss\b|\bgps\b|\bdarf\b.*prev/, 'd-encargos', 'despesa'], [/energia|copel|sanepar|agua|internet|telefon/, 'd-consumo', 'despesa'], [/aluguel|condominio/, 'd-aluguel', 'despesa'], [/salario|folha/, 'd-salarios', 'despesa'], [/rendimento|\brend\b/, 'r-financeiras', 'receita']];
  function sugerirCategoria(D, i, tipo, hist) {
    const p = padrao(i.descricao), h = hist[tipo + '|' + p]; if (p && h) return h; const r = i.tipo === 'tarifa' ? 'd-bancarias' : REGRAS.find(x => x[2] === tipo && x[0].test(p))?.[1];
    return { categoria: r && D.config.categorias.some(c => c.id === r && c.ativa !== false) ? r : '', contatoId: '' };
  }
  // Sugere o destino de cada movimento: ja (já lançado), baixa (com o lançamento), novo ou pular.
  function conciliar(D, r, contaId, hoje) {
    const imp = new Set(), mov = [], hist = {};
    for (const l of D.lancamentos) {
      if (l.cancelado || !l.pagamento) continue; const v = l.valorPago ?? l.valor;
      if (l.importId && l.contaId === contaId) imp.add(l.importId);
      if (l.importIdDestino && l.contaDestino === contaId) imp.add(l.importIdDestino);
      if (l.importId && l.importDesc && l.tipo !== 'transferencia') hist[l.tipo + '|' + padrao(l.importDesc)] = { categoria: l.categoria, contatoId: l.contatoId || '' };
      if (l.tipo === 'transferencia') { if (l.contaId === contaId) mov.push({ data: l.pagamento, valor: -v, imp: l.importId }); if (l.contaDestino === contaId) mov.push({ data: l.pagamento, valor: v, imp: l.importIdDestino }); }
      else if (l.contaId === contaId) mov.push({ data: l.pagamento, valor: l.tipo === 'receita' ? v : -v, imp: l.importId });
    }
    for (const m of Core.caixa({ lancamentos: [], retiradas: D.retiradas, investimentos: D.investimentos })) if (m.conta === contaId) mov.push({ data: m.data, valor: m.valor });
    // O extrato costuma trazer em um só crédito os boletos já baixados pelo retorno do mesmo dia.
    const lotes = {}; for (const m of mov) if (/^(cob|tar)\|/.test(m.imp || '')) { const x = lotes[m.data] ??= { b: 0, l: 0, n: 0 }; x.l += m.valor; if (m.valor > 0) { x.b += m.valor; x.n++; } }
    const chaves = new Set(r.itens.map(i => i.chave)), usado = new Set(), livres = mov.filter(m => !(m.imp && chaves.has(m.imp)));
    const fam = c => (c || '').split('|')[0], ab = D.lancamentos.filter(l => !l.cancelado && !l.pagamento && l.tipo !== 'transferencia');
    const itens = r.itens.map(i => {
      const tipo = i.valor > 0 ? 'receita' : 'despesa', x = { ...i, acao: 'novo', alvo: '', categoria: '', contatoId: '', motivo: '' };
      if (imp.has(i.chave)) return { ...x, acao: 'ja', motivo: 'Já importado', fixo: true };
      if (i.data > hoje) return { ...x, acao: 'pular', motivo: 'Data futura', fixo: true };
      const g = livres.filter(m => !m.pego && m.valor === i.valor && (m.imp && !(fam(m.imp) !== fam(i.chave)) ? false : Math.abs(Core.dias(m.data, i.data)) <= (m.imp ? 0 : 3))).sort((a, b) => Math.abs(Core.dias(a.data, i.data)) - Math.abs(Core.dias(b.data, i.data)))[0];
      if (g) { g.pego = true; return { ...x, acao: 'ja', motivo: 'Mesmo valor já lançado em ' + Core.fmtData(g.data) }; }
      const lt = lotes[i.data]; if (i.tipo === 'extrato' && lt && lt.n > 1 && (lt.b === i.valor || lt.l === i.valor)) return { ...x, acao: 'ja', motivo: 'Soma de ' + lt.n + ' boletos já baixados' };
      Object.assign(x, sugerirCategoria(D, i, tipo, hist)); if (i.tipo === 'tarifa') return { ...x, acao: i.descontada ? 'novo' : 'pular', motivo: i.descontada ? 'Descontadas do crédito' : 'Costumam vir no extrato' };
      const alvo = Math.abs(i.titulo || i.valor), doc = semZeros(i.documento);
      const c = ab.filter(l => l.tipo === tipo && !usado.has(l.id) && (l.valor === alvo || i.tipo !== 'cobranca' && tipo === 'receita' && Core.encargos(l, D, i.data).total === alvo)).map(l => {
        const nome = padrao(D.contatos.find(k => k.id === l.contatoId)?.nome).split(' ').filter(w => w.length > 3), d = Math.abs(Core.dias(l.vencimento, i.vencimento || i.data)), pd = padrao(i.descricao);
        return { l, d, n: (doc.length > 2 && semZeros(l.documento) === doc ? 100 : 0) + (nome.some(w => pd.includes(w)) ? 30 : 0) - d };
      }).filter(z => z.d <= 45 || z.n >= 50).sort((a, b) => b.n - a.n)[0];
      if (c) { usado.add(c.l.id); return { ...x, acao: 'baixa', alvo: c.l.id, motivo: '' }; }
      return x;
    });
    return itens;
  }
  // Transforma as escolhas em gravações. padroes: categoria para os novos lançamentos sem categoria própria.
  function operacoes(D, itens, contaId, padroes, novoId) {
    const o = [], usados = new Set(); let baixas = 0, novos = 0, transf = 0;
    for (const i of itens) {
      if (i.fixo || i.acao === 'ja' || i.acao === 'pular') continue; const v = Math.abs(i.valor), tipo = i.valor > 0 ? 'receita' : 'despesa', marca = { importId: i.chave, importDesc: i.descricao };
      if (i.acao === 'baixa') { const l = D.lancamentos.find(x => x.id === i.alvo); if (!l || l.pagamento || l.cancelado || usados.has(l.id)) erro('“' + i.descricao + '”: escolha um lançamento em aberto que não esteja em outra linha.'); usados.add(l.id); o.push({ col: 'lancamentos', id: l.id, dado: { ...l, pagamento: i.data, valorPago: v, contaId, ...marca } }); baixas++; }
      else if (i.acao === 'transf') { if (!i.alvo || i.alvo === contaId) erro('“' + i.descricao + '”: escolha a outra conta da transferência.'); const s = i.valor < 0; o.push({ col: 'lancamentos', id: novoId(), dado: { tipo: 'transferencia', descricao: 'Transferência entre contas', valor: v, contaId: s ? contaId : i.alvo, contaDestino: s ? i.alvo : contaId, pagamento: i.data, competencia: i.data, vencimento: i.data, ...(s ? marca : { importIdDestino: i.chave }) } }); transf++; }
      else { const cat = i.categoria || padroes[tipo]; if (!cat) erro('Falta a categoria de “' + i.descricao + '”. Escolha-a na linha ou defina a categoria para os demais.'); o.push({ col: 'lancamentos', id: novoId(), dado: { tipo, descricao: i.descricao.slice(0, 160), valor: v, categoria: cat, contatoId: i.contatoId || '', competencia: i.data, vencimento: i.data, pagamento: i.data, contaId, documento: (i.documento || '').slice(0, 60), centro: '', obs: '', ...marca } }); novos++; }
    }
    return { ops: o, baixas, novos, transf };
  }
  const Importar = { BANCOS, L400, banco, semZeros, ler, lerTexto, conciliar, operacoes, valor };
  if (typeof module !== 'undefined') module.exports = Importar; else raiz.Importar = Importar;
})(this);

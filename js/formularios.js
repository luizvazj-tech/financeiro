// Janela de formulário genérica e definição de cada cadastro.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ops = (l, v, vazio) => (vazio != null ? `<option value="">${esc(vazio)}</option>` : '') + l.map(([id, n]) => `<option value="${esc(id)}"${String(id) === String(v ?? '') ? ' selected' : ''}>${esc(n)}</option>`).join('');
const campo = (c, v, pre = 'f-') => {
  const id = pre + c.k, at = `id="${id}" name="${c.k}"${c.req ? ' required' : ''}`;
  if (c.t === 'brl') v = v ? Core.num(v) : c.zero ? '0,00' : ''; if (c.t === 'pct') v = v == null || v === '' ? '' : String(v).replace('.', ',');
  const el = c.t === 'file' ? `<input type="file" ${at} accept="${Object.keys(TIPOS_ARQ).map(x => '.' + x).join()}">` : c.t === 'sel' ? `<select ${at}>${ops(c.o, v, c.vazio)}</select>` : c.t === 'area' ? `<textarea ${at} rows="${c.l || 2}">${esc(v)}</textarea>` : c.t === 'check' ? `<input type="checkbox" ${at}${v ? ' checked' : ''}>`
    : `<input ${at} type="${c.t === 'data' ? 'date' : c.t === 'int' ? 'number' : 'text'}"${c.t === 'int' ? ` min="${c.min ?? 1}" max="${c.max ?? 999}"` : ''}${['brl', 'pct'].includes(c.t) ? ' inputmode="decimal" placeholder="' + (c.t === 'brl' ? '0,00' : '0') + '"' : ''} value="${esc(v)}" autocomplete="off">`;
  return `<label class="${c.t === 'check' ? 'chk' : ''}${c.larg ? ' larg' : ''}"${c.oculto ? ' hidden' : ''}>${c.t === 'check' ? el + `<span>${esc(c.n)}</span>` : `<span>${esc(c.n)}${c.req || c.semOpc ? '' : c.t === 'sel' ? '' : ' <small>(opcional)</small>'}</span>` + el}${c.d ? `<small>${esc(c.d)}</small>` : ''}</label>`;
};
function lerCampos(form, campos) {
  const r = {};
  for (const c of campos) {
    const e = form.elements[c.k]; if (!e) continue; if (c.t === 'file') { r[c.k] = e.files[0]; if (c.req && !r[c.k]) throw [e, 'Escolha o arquivo.']; continue; } let v = c.t === 'check' ? e.checked : e.value.trim();
    if (c.t === 'brl') { const n = Core.lerBRL(v); if (v && n == null) throw [e, 'Valor inválido em “' + c.n + '”. Use o formato 1.234,56.']; if (n != null && n < 0 && !c.neg) throw [e, '“' + c.n + '” não pode ser negativo.']; if (c.req && !n) throw [e, 'Informe “' + c.n + '”.']; v = n || 0; }
    else if (c.t === 'pct') { const n = Core.lerPct(v); if (v && n == null) throw [e, 'Percentual inválido em “' + c.n + '”.']; if (n != null && n < 0 && !c.neg) throw [e, '“' + c.n + '” não pode ser negativo.']; v = n ?? (c.nulo ? '' : 0); }
    else if (c.t === 'int') v = v === '' ? 1 : Math.round(+v); else if (c.req && !v) throw [e, 'Informe “' + c.n + '”.'];
    r[c.k] = v;
  }
  return r;
}
const nomes = l => l.filter(x => x.ativo !== false && x.ativa !== false).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(x => [x.id, x.nome]);
const comAtual = (l, todos, id) => id && !l.some(x => x[0] === id) ? [...l, [id, (todos.find(x => x.id === id) || { nome: 'Item removido' }).nome]] : l;
const TIPOS_ARQ = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', csv: 'text/csv', txt: 'text/plain', json: 'application/json' };
const CAT_DOC = ['Cadastro e registro', 'Contrato social e atas', 'Certidões', 'Tributos e guias', 'Contratos', 'Notas e comprovantes', 'Pessoal', 'Outros'];
const SIT_DOC = { pendente: 'Pendente de assinatura', assinado: 'Assinado', registrado: 'Registrado na Junta' };
async function enviarArquivo(d) {
  if (Banco.modo === 'demo') throw Error('A demonstração não recebe arquivos.'); if (!Banco.arquivos) throw Error('O envio de arquivos não está disponível neste acesso.');
  const a = d.arquivo, type = TIPOS_ARQ[a.name.split('.').pop().toLowerCase()]; if (!type) throw Error('Formato não aceito. Use PDF, imagem, CSV, TXT ou JSON.'); if (a.size > 32 * 1048576) throw Error('O arquivo passa de 32 MB.');
  try { const r = await Banco.arquivos.upload(a, { type }); d.meta = { arquivoId: r.id, tamanho: r.sizeBytes, formato: r.contentType, arquivo: a.name }; } catch (e) { throw Error({ unsupported_type: e.message, quota_or_state: 'O espaço para arquivos se esgotou.', rate_limited: 'Muitos envios em sequência. Aguarde alguns segundos.' }[e.code] || 'Não foi possível enviar o arquivo. Tente de novo.'); }
}
const descartarArquivo = d => d.meta && Banco.arquivos.delete(d.meta.arquivoId).catch(() => { });
const CP = {
  conta: (D, v, k = 'contaId', n = 'Conta') => ({ k, n, t: 'sel', o: comAtual(nomes(D.contas), D.contas, v), vazio: D.contas.length ? 'Selecione' : 'Nenhuma conta cadastrada', req: D.contas.length > 0 }),
  contato: (D, v, tipo) => ({ k: 'contatoId', n: tipo === 'receita' ? 'Cliente' : 'Fornecedor', t: 'sel', o: comAtual(nomes(D.contatos.filter(c => c.tipo === 'ambos' || c.tipo === (tipo === 'receita' ? 'cliente' : 'fornecedor'))), D.contatos, v), vazio: 'Não informado' }),
  cat: (D, v, tipo) => ({ k: 'categoria', n: 'Categoria', t: 'sel', o: comAtual(nomes(D.config.categorias.filter(c => c.tipo === tipo)), D.config.categorias, v), req: 1, vazio: 'Selecione' }),
  centro: D => ({ k: 'centro', n: 'Centro de custo', t: 'sel', o: D.config.centros.map(c => [c, c]), vazio: 'Não informado', oculto: !D.config.centros.length }),
  socio: (D, v) => ({ k: 'socioId', n: 'Sócio', t: 'sel', o: comAtual(nomes(D.socios), D.socios, v), req: 1, vazio: 'Selecione' })
};
// Cada formulário: titulo, campos(D, v, x), salvar(D, dados, original, x) -> {ops, texto}
const FORMS = {
  documento: {
    titulo: v => v.id ? 'Editar documento' : 'Guardar documento', novo: () => ({ categoria: CAT_DOC[0] }), semDesfazer: true,
    campos: (D, v) => [...(v.id ? [] : [{ k: 'arquivo', n: 'Arquivo', t: 'file', req: 1, larg: 1, d: 'PDF, imagem, CSV, TXT ou JSON, até 32 MB. Word, Excel e XML não são aceitos: converta em PDF.' }]), { k: 'nome', n: 'Título', req: 1 }, { k: 'categoria', n: 'Categoria', t: 'sel', o: CAT_DOC.map(c => [c, c]), req: 1 }, { k: 'emissao', n: 'Data do documento', t: 'data' }, { k: 'validade', n: 'Validade', t: 'data', d: 'O painel avisa 30 dias antes.' }, ...(v.situacao ? [] : [{ k: 'situacao', n: 'Situação', t: 'sel', o: Object.entries(SIT_DOC).slice(0, 2), vazio: 'Não se aplica' }]), { k: 'contatoId', n: 'Cliente ou fornecedor', t: 'sel', o: comAtual(nomes(D.contatos), D.contatos, v.contatoId), vazio: 'Não vinculado' }, { k: 'obs', n: 'Observações', t: 'area', larg: 1 }],
    antes: (d, v) => v.id ? null : enviarArquivo(d), falhou: descartarArquivo,
    salvar(D, d, v) { const { arquivo, meta, ...b } = d; return { ops: [{ col: 'documentos', id: v.id || Banco.novoId(), dado: { ...v, ...b, ...meta, ...(v.id ? {} : { enviado: Core.hoje() }) } }], texto: (v.id ? 'Alterou' : 'Guardou') + ' o documento “' + b.nome + '”' }; }
  },
  substituir: {
    titulo: () => 'Substituir arquivo', botao: 'Substituir', intro: (D, v) => `${esc(v.nome)}. O arquivo atual, ${esc(v.arquivo)}, fica guardado como versão anterior.`, ini: () => ({ arquivo: '', assinada: false, assinatura: Core.hoje() }),
    campos: (D, v) => [{ k: 'arquivo', n: 'Novo arquivo', t: 'file', req: 1, larg: 1, d: 'PDF, imagem, CSV, TXT ou JSON, até 32 MB. Converta arquivos do Word em PDF.' }, { k: 'nome', n: 'Título', req: 1, larg: 1 }, ...(v.situacao === 'pendente' ? [{ k: 'assinada', n: 'Esta versão já está assinada', t: 'check' }, { k: 'assinatura', n: 'Data da assinatura', t: 'data', semOpc: 1 }] : [])],
    antes(d) { if (d.assinada && !d.assinatura) throw Error('Informe a data da assinatura.'); if (d.assinada && d.assinatura > Core.hoje()) throw Error('A data da assinatura não pode ser futura.'); return enviarArquivo(d); }, falhou: descartarArquivo,
    salvar(D, d, v) { const { arquivoId, arquivo, tamanho, formato, enviado } = v; return { ops: [{ col: 'documentos', id: v.id, dado: { ...v, nome: d.nome, ...d.meta, enviado: Core.hoje(), versoes: [...(v.versoes || []), { arquivoId, arquivo, tamanho, formato, enviado }], ...(d.assinada ? { situacao: 'assinado', assinatura: d.assinatura } : {}) } }], texto: 'Substituiu o arquivo de “' + d.nome + '”' + (d.assinada ? ' e marcou como assinado' : '') }; }
  },
  situacao: {
    titulo: () => 'Situação do documento', ini: v => ({ situacao: { pendente: 'assinado', assinado: 'registrado' }[v.situacao] || v.situacao }),
    intro: (D, v) => esc(v.nome) + '.' + (v.efeitos ? ` ${v.efeitos.aplicado ? 'Participações já lançadas nos cadastros' : 'Quando registrado, as participações passam a ser'}: ${v.efeitos.socios.map(x => esc(D.socios.find(s => s.id === x.id)?.nome || 'sócio removido') + ', ' + Core.fmtPct(x.para.participacao)).join('; ')}.` : ''),
    campos: () => [{ k: 'situacao', n: 'Situação', t: 'sel', o: Object.entries(SIT_DOC), req: 1, larg: 1 }, { k: 'assinatura', n: 'Data da assinatura', t: 'data', semOpc: 1 }, { k: 'registro', n: 'Data do registro na Junta', t: 'data', semOpc: 1 }, { k: 'protocolo', n: 'Número do registro ou protocolo', larg: 1 }],
    aviso(D, f, v) {
      const s = f.situacao.value; f.assinatura.closest('label').hidden = s === 'pendente'; for (const k of ['registro', 'protocolo']) f[k].closest('label').hidden = s !== 'registrado';
      if (s === 'registrado') return v.efeitos && !v.efeitos.aplicado ? 'Ao salvar, o cadastro dos sócios e as regras do contrato social são atualizados.' : '';
      if (v.efeitos?.aplicado && !v.efeitos.antecipado) return 'Ao salvar, o cadastro dos sócios volta à composição anterior ao registro.';
      return s === 'assinado' && v.efeitos ? (v.efeitos.aplicado ? 'Os valores já constam dos cadastros, mas perante' : 'A assinatura não altera o cadastro dos sócios: perante') + ' a sociedade e terceiros, a cessão de quotas vale a partir da averbação (Código Civil, art. 1.057, parágrafo único). Apresente o ato à Junta em até 30 dias da assinatura (art. 1.151, § 1º).' : '';
    },
    salvar(D, d, v) {
      const h = Core.hoje(), s = d.situacao; if (s !== 'pendente' && !d.assinatura) throw Error('Informe a data da assinatura.'); if (s === 'registrado' && !d.registro) throw Error('Informe a data do registro.'); if (s !== 'pendente' && d.assinatura > h || s === 'registrado' && d.registro > h) throw Error('A data não pode ser futura.'); if (s === 'registrado' && d.registro < d.assinatura) throw Error('O registro não pode ser anterior à assinatura.');
      const b = { ...v, situacao: s, assinatura: s === 'pendente' ? '' : d.assinatura, registro: s === 'registrado' ? d.registro : '', protocolo: s === 'registrado' ? d.protocolo : '' }, e = Core.efeitosDoc(D, b, s === 'registrado');
      return { ops: [{ col: 'documentos', id: v.id, dado: e.doc }, ...e.ops], texto: 'Marcou “' + v.nome + '” como ' + SIT_DOC[s].toLowerCase().replace('junta', 'Junta') + (e.ops.length ? ' e atualizou o cadastro dos sócios' : '') };
    }
  },
  lancamento: {
    titulo: (v, x) => (v.id ? 'Editar ' : 'Nova ') + (x.tipo === 'receita' ? 'receita' : 'despesa'),
    novo: x => ({ competencia: Core.hoje(), vencimento: Core.hoje(), parcelas: 1 }),
    campos: (D, v, x) => [{ k: 'descricao', n: 'Descrição', req: 1, larg: 1 }, { k: 'valor', n: v.id ? 'Valor' : 'Valor total', t: 'brl', req: 1 }, CP.cat(D, v.categoria, x.tipo), CP.contato(D, v.contatoId, x.tipo),
      { k: 'competencia', n: 'Competência', t: 'data', req: 1, d: 'Data do fato gerador; define o mês no resultado.' }, { k: 'vencimento', n: v.id ? 'Vencimento' : 'Primeiro vencimento', t: 'data', req: 1 },
      ...(v.id ? [] : [{ k: 'parcelas', n: 'Parcelas mensais', t: 'int', max: 120 }]), CP.centro(D), { k: 'documento', n: 'Nota fiscal ou documento' },
      ...(v.id && v.pagamento ? [{ k: 'pagamento', n: 'Data da baixa', t: 'data', req: 1 }, { k: 'valorPago', n: 'Valor efetivo da baixa', t: 'brl', req: 1 }, CP.conta(D, v.contaId)] : v.id ? [] : [{ k: 'quitado', n: x.tipo === 'receita' ? 'Já recebida (primeira parcela)' : 'Já paga (primeira parcela)', t: 'check' }, { ...CP.conta(D, v.contaId), req: false, d: 'Obrigatória se já quitada.' }]),
      { k: 'obs', n: 'Observações', t: 'area', larg: 1 }],
    salvar(D, d, v, x) {
      if (v.id) return { ops: [{ col: 'lancamentos', id: v.id, dado: { ...v, ...d } }], texto: 'Alterou “' + d.descricao + '”, ' + Core.brl(d.valor) };
      const { parcelas: n, quitado, ...b } = d; if (n < 1 || n > 120) throw Error('Informe de 1 a 120 parcelas.'); if (quitado && !b.contaId && D.contas.length) throw Error('Selecione a conta em que o valor foi movimentado.'); if (quitado && b.vencimento > Core.hoje()) throw Error('Um lançamento já quitado não pode ter vencimento futuro. Use a baixa depois de salvar.');
      if (b.valor < n) throw Error('O valor é menor que o número de parcelas.');
      const g = Banco.novoId();
      return { ops: Core.dividir(b.valor, n).map((valor, i) => ({ col: 'lancamentos', id: g + (n > 1 ? '-' + (i + 1) : ''), dado: { ...b, tipo: x.tipo, valor, descricao: b.descricao + (n > 1 ? ' (' + (i + 1) + '/' + n + ')' : ''), vencimento: Core.addMeses(b.vencimento, i), pagamento: quitado && !i ? b.vencimento : '' } })), texto: 'Lançou “' + b.descricao + '”, ' + Core.brl(b.valor) + (n > 1 ? ' em ' + n + ' parcelas' : '') };
    }
  },
  baixa: {
    titulo: v => v.tipo === 'receita' ? 'Registrar recebimento' : 'Registrar pagamento', botao: 'Confirmar baixa',
    intro: (D, v) => { const e = Core.encargos(v, D, Core.hoje()); return `${esc(v.descricao)}, ${Core.brl(v.valor)}, vencimento em ${Core.fmtData(v.vencimento)}.` + (v.tipo === 'receita' && e.multa + e.juros ? ` Com multa de ${Core.brl(e.multa)} e juros de ${Core.brl(e.juros)}, o valor atualizado hoje é <b>${Core.brl(e.total)}</b>.` : ''); },
    ini: v => ({ data: Core.hoje(), pago: v.valor, contaId: v.contaId }),
    campos: (D, v) => [{ k: 'data', n: 'Data da baixa', t: 'data', req: 1 }, { k: 'pago', n: 'Valor movimentado', t: 'brl', req: 1 }, CP.conta(D, v.contaId), { k: 'parcial', n: 'Se o valor for menor, manter a diferença em aberto', t: 'check', larg: 1, d: 'Desmarcado, a diferença é tratada como desconto. Valor maior é tratado como juros e multa.' }],
    salvar(D, d, v) {
      if (d.data > Core.hoje()) throw Error('A data da baixa não pode ser futura.');
      const o = [], resto = v.valor - d.pago, div = d.parcial && resto > 0;
      o.push({ col: 'lancamentos', id: v.id, dado: { ...v, valor: div ? d.pago : v.valor, pagamento: d.data, valorPago: d.pago, contaId: d.contaId } });
      if (div) o.push({ col: 'lancamentos', id: Banco.novoId(), dado: { ...v, id: undefined, recorrenciaId: v.recorrenciaId || '', valor: resto, descricao: v.descricao.replace(/ \(saldo\)$/, '') + ' (saldo)', pagamento: '' } });
      return { ops: o, texto: (v.tipo === 'receita' ? 'Recebeu ' : 'Pagou ') + Core.brl(d.pago) + ' de “' + v.descricao + '”' };
    }
  },
  recorrencia: {
    titulo: (v, x) => (v.id ? 'Editar ' : 'Nova ') + (x.tipo === 'receita' ? 'cobrança recorrente' : 'despesa fixa'),
    novo: x => ({ periodo: 1, dia: 10, inicio: Core.ym(Core.hoje()) + '-01', categoria: x.tipo === 'receita' ? 'r-contratos' : '' }),
    campos: (D, v, x) => [{ ...CP.contato(D, v.contatoId, x.tipo), req: x.tipo === 'receita' }, { k: 'descricao', n: 'Descrição ou contrato', req: 1 }, { k: 'valor', n: 'Valor por período', t: 'brl', req: 1 }, { k: 'periodo', n: 'Periodicidade', t: 'sel', o: Object.entries(Core.PERIODOS) }, { k: 'dia', n: 'Dia do vencimento', t: 'int', max: 31 }, CP.cat(D, v.categoria, x.tipo),
      { k: 'inicio', n: 'Gerar a partir de', t: 'data', req: 1, d: 'Para contrato antigo, informe o mês em que passa a controlar aqui.' }, { k: 'fim', n: 'Término', t: 'data' }, { ...CP.conta(D, v.contaId), req: false }, CP.centro(D),
      { k: 'indice', n: 'Índice de reajuste', t: 'sel', o: ['IPCA', 'IGP-M', 'INPC', 'INCC', 'Outro'].map(i => [i, i]), vazio: 'Sem reajuste' }, { k: 'proxReajuste', n: 'Próximo reajuste', t: 'data', d: 'Periodicidade mínima de um ano (Lei 10.192/2001, art. 2º, § 1º).' },
      ...(x.tipo === 'receita' ? [{ k: 'multa', n: 'Multa por atraso (%)', t: 'pct', nulo: 1, d: 'Vazio usa o padrão das configurações.' }, { k: 'juros', n: 'Juros ao mês (%)', t: 'pct', nulo: 1 }] : []), { k: 'ativa', n: 'Ativa', t: 'check' }],
    ini: v => ({ ativa: v.ativa !== false }),
    salvar(D, d, v, x) {
      if (d.dia < 1 || d.dia > 31) throw Error('O dia do vencimento deve estar entre 1 e 31.'); if (d.fim && d.fim < d.inicio) throw Error('O término é anterior ao início.');
      return { ops: [{ col: 'recorrencias', id: v.id || Banco.novoId(), dado: { ...v, ...d, periodo: +d.periodo, tipo: x.tipo } }], texto: (v.id ? 'Alterou' : 'Cadastrou') + ' a recorrência “' + d.descricao + '”' };
    }
  },
  reajuste: {
    titulo: () => 'Aplicar reajuste', botao: 'Aplicar reajuste', intro: (D, v) => `${esc(v.descricao)}: valor atual de ${Core.brl(v.valor)}${v.indice ? ', índice ' + esc(v.indice) : ''}. Informe o percentual acumulado oficial do período.`,
    ini: v => ({ data: v.proxReajuste || Core.hoje(), perc: '' }),
    campos: () => [{ k: 'perc', n: 'Percentual acumulado', t: 'pct', neg: 1 }, { k: 'data', n: 'Válido a partir de', t: 'data', req: 1, d: 'Também corrige cobranças já geradas, em aberto, com vencimento a partir desta data.' }],
    salvar(D, d, v) {
      if (!d.perc || d.perc <= -100) throw Error('Informe o percentual do reajuste.'); const valor = Math.round(v.valor * (1 + d.perc / 100));
      const ab = D.lancamentos.filter(l => l.recorrenciaId === v.id && !l.pagamento && !l.cancelado && l.vencimento >= d.data && l.valor === v.valor);
      return { ops: [{ col: 'recorrencias', id: v.id, dado: { ...v, valor, proxReajuste: Core.addMeses(d.data, 12), historico: [...(v.historico || []), { data: d.data, perc: d.perc, de: v.valor, para: valor }] } }, ...ab.map(l => ({ col: 'lancamentos', id: l.id, dado: { ...l, valor } }))], texto: 'Reajustou “' + v.descricao + '” em ' + Core.fmtPct(d.perc) + ', para ' + Core.brl(valor) };
    }
  },
  // Arquivo de inclusão: depósito de sócio e correção do capital declarado e não pago. v.pre traz as operações sem escolha do usuário.
  inclusao: {
    titulo: v => v.pac.completo ? 'Integrar dados e documentos' : v.pre.length ? 'Corrigir o capital integralizado' : v.falta ? 'Incluir depósito de sócio' : 'Incluir comprovante', botao: 'Confirmar', semDesfazer: true, depois: () => ir('socios'),
    intro: (D, v) => { const p = v.pac.deposito, nd = v.pre.filter(o => o.col === 'documentos' && !D.documentos.some(x => x.id === o.id)).length + (v.arq ? 1 : 0); return (v.pac.completo ? `Sócios e capital conforme o aditivo, contando como integralizado só o que foi pago. ${nd ? nd + (nd === 1 ? ' documento novo' : ' documentos novos') : 'Nenhum documento novo'}. ` : v.pre.length ? 'O capital passa a mostrar somente o que foi efetivamente pago. ' : '') + (v.falta ? `${esc(Core.NATUREZAS[p.natureza][0])} de <b>${Core.brl(p.valor)}</b>, em ${Core.fmtData(p.data)}${v.arq ? ', com o comprovante para Documentos' : ''}. ` : 'O depósito já está registrado e não será lançado de novo. ') + 'Os demais lançamentos não são alterados.'; },
    campos(D, v) { if (!v.falta) return []; D = Core.comOps(D, v.pre); return [{ ...CP.socio(D, v.socioId), larg: 1 }, { k: 'contaId', n: 'Conta que recebeu o depósito', t: 'sel', o: [...nomes(D.contas), ['+', 'Criar a conta ' + v.pac.conta]], vazio: 'Selecione', req: 1, larg: 1 }, { k: 'incluso', n: 'O saldo inicial informado para essa conta já inclui este depósito?', t: 'sel', o: [['nao', 'Não, somar o depósito ao saldo'], ['sim', 'Sim, não contar duas vezes']], vazio: 'Selecione', larg: 1 }]; },
    pergunta(D, contaId, p) { const c = D.contas.find(x => x.id === contaId); return !!c && c.dataSaldo === p.data && c.saldoInicial >= p.valor; },
    aviso(D, f, v) {
      D = Core.comOps(D, v.pre); const p = v.pac.deposito, t = [], sid = v.falta ? f.socioId.value : '', soma = v.falta && p.natureza === 'integralizacao' ? p.valor : 0;
      for (const s of D.socios) if (s.subscrito && (v.pre.length || s.id === sid)) { const k = Core.capital(D, s), m = s.id === sid ? soma : 0; t.push(`${esc(s.nome)}: ${Core.brl(k.pago + m)} integralizados e ${Core.brl(Math.max(0, k.saldo - m))} a integralizar.`); }
      if (!v.falta) return t.join('<br>');
      const c = D.contas.find(x => x.id === f.contaId.value), per = this.pergunta(D, f.contaId.value, p), perto = d => d && Math.abs(Core.dias(d, p.data)) <= 3; f.incluso.closest('label').hidden = !per;
      if (D.retiradas.some(r => r.socioId === sid && r.valor === p.valor && perto(r.data)) || D.lancamentos.some(l => l.tipo === 'receita' && l.valor === p.valor && perto(l.pagamento))) t.push('<b>Já há registro de mesmo valor em data próxima.</b> Se for o mesmo depósito, cancele e exclua aquele registro antes de continuar.');
      if (f.contaId.value === '+') t.push(`A conta começa com saldo zero em ${Core.fmtData(p.data)}. O saldo passa a ${Core.brl(p.valor)}.`);
      else if (c && c.dataSaldo > p.data) t.push(`O saldo inicial da conta é de ${Core.fmtData(c.dataSaldo)}, posterior ao depósito, que por isso não altera o saldo.`);
      else if (c && (!per || f.incluso.value)) t.push(`O saldo da conta passa a ${Core.brl(Core.saldos(D, Core.hoje()).contas[c.id] + (per && f.incluso.value === 'sim' ? 0 : p.valor))}.`);
      return t.join('<br>');
    },
    async antes(d, v) { if (v.falta && this.pergunta(Banco.D, d.contaId, v.pac.deposito) && !d.incluso) throw Error('Informe se o saldo inicial já inclui este depósito.'); if (v.anexos) await v.anexos(); if (v.arq) await enviarArquivo(Object.assign(d, { arquivo: v.arq })); }, falhou: descartarArquivo,
    salvar(D, d, v) {
      const { deposito: p, documento: doc } = v.pac, o = [...v.pre]; D = Core.comOps(D, v.pre);
      if (doc && v.arq) o.push({ col: 'documentos', id: doc.id, dado: { nome: doc.nome, categoria: doc.categoria, emissao: p.data, validade: '', contatoId: '', obs: doc.obs || '', ...d.meta, enviado: Core.hoje() } });
      if (!v.falta) return { ops: o, texto: v.pac.completo ? 'Integrou os dados e os documentos da empresa' : v.pre.length ? 'Corrigiu o capital efetivamente integralizado' : 'Guardou o comprovante em Documentos' };
      const nova = d.contaId === '+', contaId = nova ? Banco.novoId() : d.contaId, s = D.socios.find(x => x.id === d.socioId); if (D.retiradas.some(r => r.id === p.id)) throw Error('Este depósito já foi incluído.');
      if (nova) o.push({ col: 'contas', id: contaId, dado: { nome: v.pac.conta, banco: v.pac.conta, saldoInicial: 0, dataSaldo: p.data, ativa: true } });
      // O saldo inicial é o do começo do dia: se já continha o depósito, ele é retirado dali para não contar duas vezes.
      if (!nova && d.incluso === 'sim' && this.pergunta(D, contaId, p)) { const c = D.contas.find(x => x.id === contaId); o.push({ col: 'contas', id: c.id, dado: { ...c, saldoInicial: c.saldoInicial - p.valor } }); }
      o.push({ col: 'retiradas', id: p.id, dado: { socioId: s.id, natureza: p.natureza, valor: p.valor, data: p.data, competencia: p.data, contaId, inss: 0, irrf: 0, ate2025: false, obs: p.obs || '' } });
      return { ops: o, texto: 'Registrou ' + Core.NATUREZAS[p.natureza][0].toLowerCase() + ' de ' + s.nome + ', ' + Core.brl(p.valor) + (v.pre.length ? ', e corrigiu o capital integralizado' : '') };
    }
  },
  retirada: {
    titulo: v => v.id ? 'Editar movimentação de sócio' : 'Nova movimentação de sócio', novo: () => ({ natureza: 'prolabore', data: Core.hoje(), competencia: Core.hoje() }),
    campos: (D, v) => [CP.socio(D, v.socioId), { k: 'natureza', n: 'Natureza', t: 'sel', o: Object.entries(Core.NATUREZAS).map(([k, n]) => [k, n[0]]), req: 1 }, { k: 'valor', n: 'Valor bruto', t: 'brl', req: 1 }, { k: 'data', n: 'Data do pagamento', t: 'data', req: 1 }, { k: 'competencia', n: 'Competência', t: 'data', req: 1 }, CP.conta(D, v.contaId),
      { k: 'inss', n: 'INSS retido', t: 'brl' }, { k: 'irrf', n: 'IRRF retido', t: 'brl' }, { k: 'ate2025', n: 'Lucro apurado até 2025, com distribuição aprovada até 31/12/2025', t: 'check', larg: 1, d: 'Fora da retenção, se pago nos termos do ato de aprovação (Lei 9.250/1995, art. 6º-A, § 3º).' },
      ...(v.id ? [] : [{ k: 'guia', n: 'Lançar o recolhimento das retenções em Despesas, com vencimento em', t: 'data', larg: 1, d: 'Em branco, não lança. Confirme a data com a contabilidade.' }]), { k: 'obs', n: 'Ato de aprovação ou observações', t: 'area', larg: 1 }],
    aviso(D, f, v) {
      const val = Core.lerBRL(f.valor.value) || 0, nat = f.natureza.value, dt = f.data.value, c = D.config; f.ate2025.closest('label').hidden = !['lucros', 'adiantamento'].includes(nat); f.inss.closest('label').hidden = nat !== 'prolabore'; f.irrf.closest('label').hidden = !['prolabore', 'lucros', 'adiantamento'].includes(nat); if (f.guia) f.guia.closest('label').hidden = f.irrf.closest('label').hidden;
      if (!val || !dt) return '';
      if (nat === 'prolabore') { const b = c.tetoInss ? Math.min(val, c.tetoInss) : val, s = Math.round(b * c.aliqInss / 100); return `Contribuição do sócio estimada: <b>${Core.brl(s)}</b> (${Core.fmtPct(c.aliqInss)}${c.tetoInss ? ', limitada ao teto configurado' : ', sem aplicar teto, que não está configurado'}). O IRRF depende da tabela progressiva vigente. <button type="button" class="lk" data-a="sugerir" data-k="inss" data-v="${s}">Usar no INSS</button>`; }
      if (['lucros', 'adiantamento'].includes(nat) && f.socioId.value && !f.ate2025.checked) { const r = Core.retencaoLucros(D, f.socioId.value, dt, val, v.id); return r.incide ? `Este sócio totaliza ${Core.brl(r.total)} em lucros no mês, acima de ${Core.brl(c.limiteLucros)}. Retenção de ${Core.fmtPct(c.aliqLucros)} sobre o total do mês, menos o já retido: <b>${Core.brl(r.irrf)}</b> (Lei 9.250/1995, art. 6º-A). <button type="button" class="lk" data-a="sugerir" data-k="irrf" data-v="${r.irrf}">Usar no IRRF</button>` : `Total do sócio em lucros no mês: ${Core.brl(r.total)}. Não supera ${Core.brl(c.limiteLucros)}; sem retenção pelo art. 6º-A da Lei 9.250/1995.`; }
      if (nat === 'mutuo') return 'Empréstimo a sócio pede contrato escrito e pode gerar IOF. Confirme o tratamento com a contabilidade.';
      return '';
    },
    salvar(D, d, v) {
      const { guia, ...b } = d; if (b.data > Core.hoje()) throw Error('Registre a movimentação na data em que ocorrer; não use data futura.');
      if (b.natureza !== 'prolabore') b.inss = 0; if (!['prolabore', 'lucros', 'adiantamento'].includes(b.natureza)) b.irrf = 0; if (!['lucros', 'adiantamento'].includes(b.natureza)) b.ate2025 = false;
      const ret = b.inss + b.irrf, n = Core.NATUREZAS[b.natureza][0], s = D.socios.find(x => x.id === b.socioId)?.nome; if (ret >= b.valor) throw Error('As retenções não podem alcançar o valor bruto.');
      const o = [{ col: 'retiradas', id: v.id || Banco.novoId(), dado: { ...v, ...b } }];
      if (guia && ret) o.push({ col: 'lancamentos', id: Banco.novoId(), dado: { tipo: 'despesa', descricao: 'Retenções sobre ' + n.toLowerCase() + ', ' + s, categoria: 'd-retencoes', valor: ret, competencia: b.data, vencimento: guia, pagamento: '', contaId: b.contaId } });
      return { ops: o, texto: (v.id ? 'Alterou ' : 'Registrou ') + n.toLowerCase() + ' de ' + s + ', ' + Core.brl(b.valor) };
    }
  },
  investimento: {
    titulo: v => v.id ? 'Editar investimento' : 'Novo investimento', novo: () => ({ tipo: 'aplicacao', data: Core.hoje() }),
    campos: (D, v) => [{ k: 'nome', n: 'Nome', req: 1, larg: 1 }, { k: 'tipo', n: 'Tipo', t: 'sel', o: Object.entries(TIPOS_INV), req: 1 }, { k: 'instituicao', n: 'Instituição ou fornecedor' }, ...(v.id ? [] : [{ k: 'valor', n: 'Valor inicial', t: 'brl', req: 1 }, { k: 'data', n: 'Data', t: 'data', req: 1 }, { ...CP.conta(D), d: 'Investimento anterior à data do saldo inicial da conta não altera o caixa.' }]), { k: 'obs', n: 'Observações', t: 'area', larg: 1 }],
    salvar(D, d, v) { const { valor, data, contaId, ...b } = d; if (!v.id && data > Core.hoje()) throw Error('A data não pode ser futura.'); return { ops: [{ col: 'investimentos', id: v.id || Banco.novoId(), dado: { ...v, ...b, movs: v.movs || [{ id: Banco.novoId(), tipo: 'aporte', valor, data, contaId }] } }], texto: (v.id ? 'Alterou o investimento “' : 'Cadastrou o investimento “') + b.nome + '”' }; }
  },
  movinv: {
    titulo: () => 'Movimentar investimento', intro: (D, v) => `${esc(v.nome)}, posição atual de ${Core.brl(Core.saldoInv(v))}.`, ini: () => ({ mov: 'ajuste', data: Core.hoje() }),
    campos: (D, v) => [{ k: 'mov', n: 'Movimento', t: 'sel', o: [['ajuste', v.tipo === 'imobilizado' ? 'Depreciação ou reavaliação' : 'Rendimento ou perda'], ['aporte', 'Novo aporte'], ['resgate', v.tipo === 'imobilizado' ? 'Venda ou baixa' : 'Resgate']] }, { k: 'valor', n: 'Valor', t: 'brl', req: 1, neg: 1, d: 'Use sinal negativo para perda ou depreciação.' }, { k: 'data', n: 'Data', t: 'data', req: 1 }, { ...CP.conta(D), req: false, d: 'Para aporte e resgate.' }],
    salvar(D, d, v) { const sd = Core.saldoInv(v); if (d.mov !== 'ajuste' && d.valor < 0) throw Error('Aporte e resgate devem ser positivos.'); if (d.mov === 'resgate' && d.valor > sd) throw Error('O resgate supera a posição atual. Lance antes o rendimento.'); if (d.mov === 'ajuste' && sd + d.valor < 0) throw Error('O ajuste deixaria a posição negativa.'); if (d.data > Core.hoje()) throw Error('A data não pode ser futura.'); if (d.mov !== 'ajuste' && !d.contaId && D.contas.length) throw Error('Selecione a conta.'); return { ops: [{ col: 'investimentos', id: v.id, dado: { ...v, movs: [...v.movs, { id: Banco.novoId(), tipo: d.mov, valor: d.valor, data: d.data, contaId: d.mov === 'ajuste' ? '' : d.contaId }] } }], texto: 'Movimentou “' + v.nome + '”, ' + Core.brl(d.valor) }; }
  },
  contato: {
    titulo: v => v.id ? 'Editar cadastro' : 'Novo cliente ou fornecedor', novo: x => ({ tipo: x.tipo || 'cliente' }), ini: v => ({ ativo: v.ativo !== false }),
    campos: () => [{ k: 'nome', n: 'Nome ou razão social', req: 1, larg: 1 }, { k: 'tipo', n: 'Tipo', t: 'sel', o: [['cliente', 'Cliente'], ['fornecedor', 'Fornecedor'], ['ambos', 'Cliente e fornecedor']] }, { k: 'documento', n: 'CPF ou CNPJ' }, { k: 'email', n: 'E-mail' }, { k: 'telefone', n: 'Telefone' }, { k: 'obs', n: 'Observações', t: 'area', larg: 1 }, { k: 'ativo', n: 'Ativo', t: 'check' }],
    salvar: (D, d, v) => ({ ops: [{ col: 'contatos', id: v.id || Banco.novoId(), dado: { ...v, ...d } }], texto: (v.id ? 'Alterou' : 'Cadastrou') + ' “' + d.nome + '”' })
  },
  conta: {
    titulo: v => v.id ? 'Editar conta' : 'Nova conta', novo: () => ({ dataSaldo: Core.hoje() }), ini: v => ({ ativa: v.ativa !== false }),
    campos: () => [{ k: 'nome', n: 'Nome', req: 1 }, { k: 'banco', n: 'Banco' }, { k: 'saldoInicial', n: 'Saldo inicial', t: 'brl', neg: 1, zero: 1 }, { k: 'dataSaldo', n: 'Data do saldo inicial', t: 'data', req: 1, d: 'Saldo no começo desse dia. Movimentos anteriores não alteram a conta.' }, { k: 'ativa', n: 'Ativa', t: 'check' }],
    salvar: (D, d, v) => ({ ops: [{ col: 'contas', id: v.id || Banco.novoId(), dado: { ...v, ...d } }], texto: (v.id ? 'Alterou' : 'Cadastrou') + ' a conta “' + d.nome + '”' })
  },
  socio: {
    titulo: v => v.id ? 'Editar sócio' : 'Novo sócio', ini: v => ({ ativo: v.ativo !== false }),
    campos: () => [{ k: 'nome', n: 'Nome', req: 1 }, { k: 'participacao', n: 'Participação no capital (%)', t: 'pct' }, { k: 'cpf', n: 'CPF' }, { k: 'nascimento', n: 'Data de nascimento', t: 'data' }, { k: 'estadoCivil', n: 'Estado civil' }, { k: 'profissao', n: 'Profissão' }, { k: 'endereco', n: 'Endereço', larg: 1 }, { k: 'subscrito', n: 'Capital subscrito', t: 'brl' }, { k: 'integralizado', n: 'Pago antes do uso do sistema', t: 'brl', d: 'Só o efetivamente pago e não lançado em Nova movimentação. Não movimenta o caixa.' }, { k: 'declarado', n: 'Declarado como integralizado no contrato', t: 'brl', d: 'Serve para apontar divergência com o que foi pago.' }, { k: 'prazoCapital', n: 'Prazo para integralizar', t: 'data' }, { k: 'administrador', n: 'Administrador', t: 'check' }, { k: 'ativo', n: 'Ativo', t: 'check' }],
    salvar(D, d, v) { if (v.declarado == null && !d.declarado) delete d.declarado; if (d.integralizado > d.subscrito) throw Error('O valor integralizado supera o subscrito.'); const t = d.participacao + Core.soma(D.socios.filter(s => s.id !== v.id && s.ativo !== false), s => s.participacao || 0); if (d.ativo && t > 100.001) throw Error('A soma das participações chegaria a ' + Core.fmtPct(Math.round(t * 100) / 100) + '.'); return { ops: [{ col: 'socios', id: v.id || Banco.novoId(), dado: { ...v, ...d } }], texto: (v.id ? 'Alterou' : 'Cadastrou') + ' o sócio “' + d.nome + '”' }; }
  },
  transferencia: {
    titulo: () => 'Transferência entre contas', novo: () => ({ pagamento: Core.hoje() }),
    campos: D => [CP.conta(D, '', 'contaId', 'Conta de origem'), CP.conta(D, '', 'contaDestino', 'Conta de destino'), { k: 'valor', n: 'Valor', t: 'brl', req: 1 }, { k: 'pagamento', n: 'Data', t: 'data', req: 1 }],
    salvar(D, d) { if (!d.contaId || d.contaId === d.contaDestino) throw Error('Escolha duas contas diferentes.'); if (d.pagamento > Core.hoje()) throw Error('A data não pode ser futura.'); return { ops: [{ col: 'lancamentos', id: Banco.novoId(), dado: { ...d, tipo: 'transferencia', descricao: 'Transferência entre contas', competencia: d.pagamento, vencimento: d.pagamento } }], texto: 'Transferiu ' + Core.brl(d.valor) + ' entre contas' }; }
  },
  categoria: {
    titulo: v => v.id ? 'Editar categoria' : 'Nova categoria', novo: () => ({ grupo: 'ADM' }), ini: v => ({ ativa: v.ativa !== false, grupo: v.grupo === 'NE' ? 'NE-' + v.tipo : v.grupo }),
    campos: (D, v) => [{ k: 'nome', n: 'Nome', req: 1 }, { k: 'grupo', n: 'Posição no resultado', t: 'sel', o: Object.entries(Core.GRUPOS).flatMap(([k, [t, n]]) => k === 'NE' ? [['NE-receita', 'Entrada fora do resultado'], ['NE-despesa', 'Saída fora do resultado']] : [[k, (t === 'receita' ? 'Receita: ' : 'Despesa: ') + n]]), d: 'Itens fora do resultado movem o caixa sem afetar o lucro, como empréstimos.' }, { k: 'ativa', n: 'Ativa', t: 'check' }],
    salvar(D, d, v) { const ne = d.grupo.startsWith('NE'), tipo = ne ? d.grupo.slice(3) : Core.GRUPOS[d.grupo][0]; if (v.id && tipo !== v.tipo && D.lancamentos.concat(D.recorrencias).some(l => l.categoria === v.id)) throw Error('Categoria em uso não pode mudar entre receita e despesa.'); const c = { id: v.id || Banco.novoId(), nome: d.nome, ativa: d.ativa, tipo, grupo: ne ? 'NE' : d.grupo }, l = D.config.categorias; return { ops: [{ col: 'config', id: 'geral', dado: { ...D.config, categorias: v.id ? l.map(x => x.id === v.id ? c : x) : [...l, c] } }], texto: (v.id ? 'Alterou' : 'Criou') + ' a categoria “' + d.nome + '”' }; }
  }
};
const TIPOS_INV = { aplicacao: 'Aplicação financeira', imobilizado: 'Máquinas, veículos e bens', participacao: 'Participação ou outro' };
const Janela = {
  atual: null,
  abrir(nome, v = {}, x = {}, vals) {
    const F = FORMS[nome], D = Banco.D, el = $('#janela'); if (!Banco.podeGravar()) return aviso('Os dados ainda não estão disponíveis para gravação.', 1);
    if (!v.id && F.novo) v = { ...F.novo(x), ...v }; const cs = F.campos(D, v, x), ini = { ...v, ...(F.ini?.(v) || {}) }; if (!('contaId' in ini) || !ini.contaId) { const a = D.contas.filter(c => c.ativa !== false); if (a.length === 1 && nome !== 'investimento') ini.contaId = a[0].id; }
    this.atual = { nome, v, x, cs };
    el.innerHTML = `<form id="fj" novalidate><h2>${esc(F.titulo(v, x))}</h2>${F.intro ? `<p>${F.intro(D, v)}</p>` : ''}<div class="campos">${cs.map(c => campo(c, ini[c.k])).join('')}</div><p class="nota" id="fj-aviso" hidden></p><p class="erro" id="fj-erro" role="alert" hidden></p><footer><button type="button" data-a="fechar">Cancelar</button><button class="pri">${F.botao || 'Salvar'}</button></footer></form>`;
    const f = $('#fj'); if (vals) for (const [k, w] of Object.entries(vals)) { const e = f.elements[k]; if (e && e.type !== 'file') e.type === 'checkbox' ? e.checked = w : e.value = w; }
    const av = () => { if (!F.aviso) return; const t = F.aviso(D, f.elements, v), p = $('#fj-aviso'); p.innerHTML = t; p.hidden = !t; }; av(); f.oninput = av; this.av = av;
    f.onsubmit = async e => { e.preventDefault(); const er = $('#fj-erro'), b = $('.pri', f); er.hidden = true; if (b.disabled) return; try { const dd = lerCampos(f, cs); b.disabled = true; if (F.antes) { b.textContent = 'Enviando…'; await F.antes(dd, v); } const r = F.salvar(Banco.D, dd, v, x); try { await Banco.gravar(r.ops, r.texto, F.semDesfazer); } catch (z) { await F.falhou?.(dd); throw z; } this.fechar(); F.depois?.(); aviso(r.texto + '.', 0, !F.semDesfazer); } catch (z) { b.disabled = false; b.textContent = F.botao || 'Salvar'; const [c, m] = Array.isArray(z) ? z : [null, z.message]; er.textContent = m; er.hidden = false; c?.focus(); } };
    if (!el.open) el.showModal(); $('input:not([type=checkbox]),select', f)?.focus();
  },
  informar(titulo, texto) { const el = $('#janela'); this.atual = null; $('#aviso').hidden = true; el.innerHTML = `<form id="fj"><h2>${esc(titulo)}</h2><p>${esc(texto)}</p><footer><button class="pri">Entendi</button></footer></form>`; $('#fj').onsubmit = e => { e.preventDefault(); this.fechar(); }; if (!el.open) el.showModal(); },
  confirmar(titulo, texto, botao, fazer) { const el = $('#janela'); this.atual = null; el.innerHTML = `<form id="fj"><h2>${esc(titulo)}</h2><p>${esc(texto)}</p><p class="erro" id="fj-erro" role="alert" hidden></p><footer><button type="button" data-a="fechar">Cancelar</button><button class="pri per">${esc(botao)}</button></footer></form>`; $('#fj').onsubmit = async e => { e.preventDefault(); const b = $('.per', el); if (b.disabled) return; b.disabled = true; try { await fazer(); this.fechar(); } catch (z) { b.disabled = false; $('#fj-erro').textContent = z.message; $('#fj-erro').hidden = false; } }; if (!el.open) el.showModal(); },
  fechar() { this.atual = null; $('#janela').close(); },
  valores() { const f = $('#fj'); return f && this.atual ? Object.fromEntries(this.atual.cs.map(c => [c.k, f.elements[c.k]?.type === 'checkbox' ? f.elements[c.k].checked : f.elements[c.k]?.value])) : null; }
};
let tAviso; function aviso(t, erro, desf) { const e = $('#aviso'); e.className = erro ? 'err' : ''; e.innerHTML = `<span>${esc(t)}</span>${desf && Banco.desfazer ? '<button data-a="desfazer">Desfazer</button>' : ''}`; e.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => e.hidden = true, desf ? 9000 : 6000); }

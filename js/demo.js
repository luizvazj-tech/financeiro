// Dados fictícios do modo de demonstração. Ficam só na memória da página: nada daqui é gravado no banco.
function dadosDemo() {
  const C = Core, h = C.hoje(), m0 = C.ym(h), D = { lancamentos: [], retiradas: [], investimentos: [], recorrencias: [], contatos: [], contas: [], socios: [], orcamentos: [], simulacoes: [], documentos: [], auditoria: [] };
  const ini = C.addMes(m0, -11), varia = (v, i) => Math.round(v * (1 + Math.sin(i * 1.7) * .16) / 1000) * 1000;
  D.config = { ...C.PADRAO, empresa: 'Empresa Exemplo Ltda.', multa: 2, juros: 1, reserva: 6000000, centros: ['Matriz', 'Projeto Norte'] };
  D.contas = [{ id: 'c1', nome: 'Conta corrente', banco: 'Banco Exemplo', saldoInicial: 8500000, dataSaldo: ini + '-01', ativa: true }, { id: 'c2', nome: 'Caixa interno', banco: '', saldoInicial: 300000, dataSaldo: ini + '-01', ativa: true }];
  D.socios = [{ id: 's1', nome: 'Sócio A', participacao: 60, subscrito: 6000000, integralizado: 6000000, declarado: 6000000, ativo: true }, { id: 's2', nome: 'Sócio B', participacao: 40, subscrito: 4000000, integralizado: 2500000, declarado: 2500000, prazoCapital: C.addMes(m0, 14) + '-01', ativo: true }];
  D.contatos = ['Cliente Aurora', 'Cliente Boreal', 'Cliente Cedro', 'Cliente Delta'].map((nome, i) => ({ id: 'k' + i, nome, tipo: 'cliente', ativo: true })).concat([{ id: 'k9', nome: 'Imobiliária Exemplo', tipo: 'fornecedor', ativo: true }]);
  const rec = (id, tipo, descricao, contatoId, categoria, valor, dia) => D.recorrencias.push({ id, tipo, descricao, contatoId, categoria, valor, dia, periodo: 1, inicio: ini + '-01', fim: '', contaId: 'c1', indice: 'IPCA', proxReajuste: C.addMes(m0, 1) + '-01', ativa: true });
  rec('r1', 'receita', 'Assessoria mensal', 'k0', 'r-contratos', 2200000, 5); rec('r2', 'receita', 'Manutenção contratada', 'k1', 'r-contratos', 1450000, 10); rec('r3', 'receita', 'Suporte mensal', 'k2', 'r-contratos', 880000, 15);
  rec('r4', 'despesa', 'Aluguel da sede', 'k9', 'd-aluguel', 720000, 8); rec('r5', 'despesa', 'Honorários contábeis', '', 'd-contabil', 190000, 12);
  for (const o of C.pendentes(D, m0)) {
    const l = { id: o.id, ...C.deRecorrencia(o) }; if (l.vencimento < h && !(l.contatoId === 'k2' && l.vencimento > C.addDias(h, -50))) l.pagamento = l.vencimento; D.lancamentos.push(l);
  }
  C.meses(ini, m0).forEach((m, i) => {
    const add = (tipo, descricao, categoria, valor, dia, contatoId = '') => { const v = C.noMes(m, dia); D.lancamentos.push({ id: 'x' + D.lancamentos.length, tipo, descricao, categoria, valor, competencia: v, vencimento: v, pagamento: v <= h ? v : '', contaId: 'c1', contatoId, centro: i % 2 ? 'Matriz' : 'Projeto Norte' }); };
    add('receita', 'Projeto por etapa', 'r-servicos', varia(3600000, i), 18, 'k3'); add('despesa', 'Folha de pagamento', 'd-salarios', varia(1900000, 3), 5); add('despesa', 'Encargos da folha', 'd-encargos', 610000, 20);
    add('despesa', 'Materiais de projeto', 'd-materiais', varia(1150000, i + 2), 14); add('despesa', 'DAS do mês', 'd-tributos', varia(640000, i), 20); add('despesa', 'Campanhas', 'd-marketing', varia(260000, i + 4), 22); add('despesa', 'Tarifas bancárias', 'd-bancarias', 18000, 28);
    for (const [s, v] of [['s1', 600000], ['s2', 400000]]) if (C.noMes(m, 5) <= h) D.retiradas.push({ id: 'p' + s + m, socioId: s, natureza: 'prolabore', valor: v, irrf: 0, inss: Math.round(v * .11), data: C.noMes(m, 5), contaId: 'c1' });
    if (i % 3 === 2 && C.noMes(m, 25) <= h) for (const [s, v] of [['s1', 1800000], ['s2', 1200000]]) D.retiradas.push({ id: 'l' + s + m, socioId: s, natureza: 'lucros', valor: v, irrf: 0, inss: 0, data: C.noMes(m, 25), contaId: 'c1' });
  });
  D.investimentos = [
    { id: 'i1', nome: 'CDB liquidez diária', tipo: 'aplicacao', instituicao: 'Banco Exemplo', movs: [{ id: 'a', tipo: 'aporte', data: C.addMes(ini, 2) + '-12', valor: 3000000, contaId: 'c1' }, { id: 'b', tipo: 'ajuste', data: C.addMes(ini, 8) + '-28', valor: 168000 }] },
    { id: 'i2', nome: 'Notebooks da equipe', tipo: 'imobilizado', instituicao: '', movs: [{ id: 'a', tipo: 'aporte', data: C.addMes(ini, 4) + '-10', valor: 1400000, contaId: 'c1' }, { id: 'b', tipo: 'ajuste', data: C.addMes(ini, 10) + '-28', valor: -140000 }] }];
  D.orcamentos = [{ id: m0.slice(0, 4), metas: { 'r-servicos': 3800000, 'r-contratos': 4500000, 'd-salarios': 1900000, 'd-materiais': 1100000, 'd-marketing': 250000, 'd-aluguel': 720000 } }];
  return D;
}
if (typeof module !== 'undefined') module.exports = dadosDemo;

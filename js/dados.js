// Camada de dados: banco do artefato (tempo real), navegador (site estático) ou memória (demonstração), com desfazer e trilha de auditoria.
const COLS = ['retiradas', 'investimentos', 'recorrencias', 'contatos', 'contas', 'socios', 'orcamentos', 'simulacoes', 'documentos', 'auditoria'];
const ANO_BASE = 2024;
const vazio = () => ({ lancamentos: [], config: { ...Core.PADRAO }, ...Object.fromEntries(COLS.map(c => [c, []])) });
const Banco = {
  D: vazio(), modo: 'conectando', pronto: false, desatualizado: false, usuario: null, uid: null, db: null, ouvir: () => {}, partes: {}, desfazer: null,
  novoId: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  async iniciar() {
    const c = window.claude; if (!c?.use) {
      let l; try { l = await Local.criar(); } catch { this.modo = 'indisponivel'; return this.ouvir(); }
      if (this.modo === 'demo') return;
      Object.assign(this, { local: true, db: l.db, arquivos: l.arquivos, baixas: l.downloads, modo: 'banco' }); return this.assinar();
    }
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
    if (this.modo === 'demo') return;
    this.usuario = user; this.uid = user ? await user.id().catch(() => null) : null;
    if (!db) { this.modo = 'indisponivel'; return this.ouvir(); }
    if (user && await user.canEdit() === false) { this.modo = 'negado'; return this.ouvir(); }
    this.db = db; this.modo = 'banco'; this.assinar();
  },
  // Lançamentos ficam divididos por ano do vencimento (lanc/AAAA/itens), para que o volume de um ano não pese nos demais.
  anoDe(venc) { return Math.min(Math.max(+(venc || '').slice(0, 4) || ANO_BASE, ANO_BASE), new Date().getFullYear() + 1); },
  caminho(col, id, dado) { return col === 'lancamentos' ? 'lanc/' + (dado?._ano || this.anoDe(dado?.vencimento)) + '/itens/' + id : col + '/' + id; },
  assinar() {
    const fontes = COLS.map(c => [c, c, this.db.collection(c)]);
    for (let a = ANO_BASE; a <= new Date().getFullYear() + 1; a++) fontes.push(['lancamentos', 'lanc' + a, this.db.collection('lanc/' + a + '/itens'), a]);
    const firmes = new Set(), total = fontes.length + 1, parar = [];
    const relogio = setTimeout(() => { this.desatualizado = true; this.ouvir(); }, 10000);
    const chegou = (k, meta) => { if (this.modo !== 'banco') return; if (meta.fromCache) firmes.delete(k); else firmes.add(k); if (firmes.size === total) { this.pronto = true; this.desatualizado = false; clearTimeout(relogio); } else if (this.pronto) this.desatualizado = true; if (this.pronto || this.desatualizado) this.ouvir(); };
    const erro = () => { clearTimeout(relogio); this.falha = true; this.desatualizado = true; this.ouvir(); };
    for (const [col, k, ref, ano] of fontes) parar.push(ref.onSnapshot(s => {
      if (this.modo !== 'banco') return;
      this.partes[k] = s.docs.map(d => ({ ...d.data(), id: d.id, ...(ano ? { _ano: ano } : {}) }));
      this.D[col] = ano ? Object.keys(this.partes).filter(x => /^lanc\d/.test(x)).flatMap(x => this.partes[x]) : this.partes[k];
      chegou(k, s.metadata);
    }, erro));
    parar.push(this.db.doc('config/geral').onSnapshot(s => { if (this.modo !== 'banco') return; this.D.config = { ...Core.PADRAO, ...(s.exists ? s.data() : {}) }; chegou('config', s.metadata); }, erro));
    this.parar = () => parar.forEach(f => f());
  },
  demo(dados) { this.parar?.(); this.modo = 'demo'; this.D = dados; this.pronto = true; this.desatualizado = false; this.ouvir(); },
  podeGravar() { return this.modo === 'demo' || (this.modo === 'banco' && this.pronto && !this.falha); },
  achar(col, id) { return col === 'config' ? { ...this.D.config } : this.D[col].find(x => x.id === id); },
  // ops: [{col, id, dado|null}] — dado é o documento inteiro; null exclui.
  async gravar(ops, texto, semDesfazer) {
    if (!this.podeGravar()) throw Error('Os dados ainda não foram carregados por completo. Aguarde a conexão e tente de novo.');
    const antes = ops.map(o => { const a = this.achar(o.col, o.id); return { col: o.col, id: o.id, dado: a ? structuredClone(a) : null }; });
    const feitas = [];
    const uma = async (o, i) => {
      if (this.modo === 'demo') { if (o.col === 'config') this.D.config = { ...Core.PADRAO, ...o.dado }; else { const l = this.D[o.col].filter(x => x.id !== o.id); if (o.dado) l.push({ ...o.dado, id: o.id }); this.D[o.col] = l; } return; }
      const base = antes[i].dado, ref = this.db.doc(this.caminho(o.col, o.id, base || o.dado));
      if (!o.dado) return ref.delete();
      const { id, _ano, ...corpo } = o.dado; return ref.set(JSON.parse(JSON.stringify(corpo)));
    };
    try { for (let i = 0; i < ops.length; i += 6) await Promise.all(ops.slice(i, i + 6).map((o, j) => uma(o, i + j).then(() => feitas.push(i + j)))); }
    catch (e) { if (feitas.length) this.desfazer = { ops: feitas.map(i => antes[i]), texto }; throw Error((feitas.length ? feitas.length + ' de ' + ops.length + ' registros foram gravados. ' : '') + ({ quota_exceeded: 'O espaço do banco de dados se esgotou.', resource_exhausted: 'Muitas gravações em sequência. Aguarde alguns segundos.', invalid_argument: 'A gravação foi recusada: verifique se o seu acesso é de editor.' }[e.code] || 'Falha de comunicação com o banco. Tente de novo.')); }
    this.desfazer = semDesfazer ? null : { ops: antes, texto };
    this.registrar(texto); if (this.modo === 'demo') this.ouvir();
  },
  async lerArquivo(id) { const b = this.local ? await this.arquivos.ler(id) : await fetch('/_blob/' + id).then(r => r.ok ? r.blob() : null, () => null); if (!b) throw Error('O arquivo não pôde ser lido.'); return b; },
  async reverter() { const d = this.desfazer; if (!d) return; await this.gravar(d.ops, 'Desfeito: ' + d.texto, true); },
  // Trilha: um documento por sessão de uso, com vários eventos, para não esgotar o limite de documentos.
  reg: null, fila: Promise.resolve(),
  registrar(texto) {
    if (!this.reg || this.reg.eventos.length >= 300) this.reg = { id: Core.hoje() + '_' + this.novoId(), eventos: [] };
    const r = this.reg; r.eventos.push({ t: new Date().toISOString(), uid: this.uid || '', texto, v: VERSOES[0].v });
    if (this.modo === 'demo') { this.D.auditoria = this.D.auditoria.filter(x => x.id !== r.id).concat([{ id: r.id, eventos: [...r.eventos] }]); return; }
    this.fila = this.fila.then(() => this.db.doc('auditoria/' + r.id).set({ eventos: [...r.eventos] })).catch(() => { this.falhaAuditoria = true; });
  }
};

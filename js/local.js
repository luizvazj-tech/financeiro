// Fora do claude.ai (site estático, como o Render), oferece as mesmas interfaces de banco, arquivos e downloads, com os dados no navegador (IndexedDB).
const Local = {
  abrir: () => new Promise((ok, no) => {
    const r = indexedDB.open('mallora-financeiro', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('arquivos'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(Error('bloqueado'));
  }),
  async criar() {
    const idb = await this.abrir(), mem = new Map(), subs = new Set(), meta = { fromCache: false };
    const ler = (loja, k) => new Promise((ok, no) => { const r = idb.transaction(loja).objectStore(loja).get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const gravar = (loja, f) => new Promise((ok, no) => { const t = idb.transaction(loja, 'readwrite'); f(t.objectStore(loja)); t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(Object.assign(Error('O navegador não gravou os dados.'), { code: 'quota_exceeded' })); });
    const carregar = () => new Promise((ok, no) => { const n = new Map(), r = idb.transaction('docs').objectStore('docs').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { n.set(c.key, c.value); c.continue(); } else { mem.clear(); n.forEach((v, k) => mem.set(k, v)); ok(); } }; r.onerror = () => no(r.error); });
    await carregar();
    const snap = k => ({ id: k.split('/').pop(), exists: mem.has(k), data: () => structuredClone(mem.get(k)), metadata: meta });
    const casa = (s, k) => s.doc ? s.p === k : k.startsWith(s.p + '/') && k.lastIndexOf('/') === s.p.length;
    const emitir = s => s.f(s.doc ? snap(s.p) : { docs: [...mem.keys()].filter(k => casa(s, k)).map(snap), metadata: meta });
    const avisar = k => subs.forEach(s => { if (!k || casa(s, k)) emitir(s); });
    const assinar = (p, doc) => f => { const s = { p, doc, f }; subs.add(s); queueMicrotask(() => subs.has(s) && emitir(s)); return () => subs.delete(s); };
    // Outras abas abertas no mesmo navegador recebem as alterações.
    const canal = window.BroadcastChannel ? new BroadcastChannel('mallora-financeiro') : null; if (canal) canal.onmessage = () => carregar().then(() => avisar());
    const mudou = k => { avisar(k); canal?.postMessage(k); };
    navigator.storage?.persist?.().catch(() => { });
    return {
      db: { collection: p => ({ onSnapshot: assinar(p, false) }), doc: p => ({ onSnapshot: assinar(p, true), set: async d => { await gravar('docs', s => s.put(d, p)); mem.set(p, structuredClone(d)); mudou(p); }, delete: async () => { await gravar('docs', s => s.delete(p)); mem.delete(p); mudou(p); } }) },
      arquivos: {
        async upload(a, { type }) { const id = crypto.randomUUID().replace(/-/g, ''); await gravar('arquivos', s => s.put(new Blob([a], { type }), id)); return { id, sizeBytes: a.size, contentType: type }; },
        delete: id => gravar('arquivos', s => s.delete(id)), ler: id => ler('arquivos', id), por: (id, blob) => gravar('arquivos', s => s.put(blob, id))
      },
      downloads: { async save({ filename, data }) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = document.createElement('a'); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } }
    };
  }
};

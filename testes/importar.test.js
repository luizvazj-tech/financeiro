const C=require('../js/core.js');global.Core=C;const I=require('../js/importar.js'),t=require('node:test'),a=require('node:assert').strict,zlib=require('node:zlib');
// Arquivos fictícios montados pelas posições dos manuais.
const enc=s=>Uint8Array.from(Buffer.from(s,'latin1'));
const reg=(n,cs)=>{const r=Array(n).fill(' ');for(const [p,v] of cs)[...String(v)].forEach((c,i)=>r[p-1+i]=c);return r.join('')};
const z=(v,n)=>String(v).padStart(n,'0');
const base=()=>({config:{...C.PADRAO},lancamentos:[],retiradas:[],investimentos:[],recorrencias:[],contas:[{id:'c',saldoInicial:100000,dataSaldo:'2026-01-01'},{id:'d',saldoInicial:0,dataSaldo:'2026-01-01'}],contatos:[{id:'k',nome:'Cliente Aurora'}],socios:[]});
const L=o=>({id:'l'+Math.random(),tipo:'receita',categoria:'r-servicos',valor:50000,descricao:'x',competencia:'2026-03-10',vencimento:'2026-03-10',pagamento:'',contaId:'c',...o});
const OFX=(m,s='')=>`OFXHEADER:100\nDATA:OFXSGML\nCHARSET:1252\n\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>0341<BRANCHID>1234<ACCTID>56789-0<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST><DTSTART>20260301<DTEND>20260331${m}</BANKTRANLIST>${s}</STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
const TR=(id,d,v,m,tp='OTHER')=>`\n<STMTTRN><TRNTYPE>${tp}<DTPOSTED>${d}100000[-3:BRT]<TRNAMT>${v}<FITID>${id}<MEMO>${m}\n</STMTTRN>`;
const h240=(b,rr='2')=>reg(240,[[1,b],[4,'00000'],[143,rr]]),h400=(b,x='2')=>reg(400,[[1,'0'+x],[77,b],[395,'000001']]);

t('OFX: sinal, vírgula, acento, saldo e conta',async()=>{const r=await I.ler(enc(OFX(TR('1','20260310','500.00','PIX RECEBIDO CLIENTE AURORA')+TR('2','20260311','-1.234,56','Pagamento &amp; serviço')+TR('3','20260312','10.00','TARIFA','DEBIT'),'<LEDGERBAL><BALAMT>99.10<DTASOF>20260331</LEDGERBAL>')),'e.ofx');a.equal(r.cod,341);a.equal(r.conta,'56789-0');a.deepEqual(r.itens.map(i=>i.valor),[50000,-123456,-1000]);a.equal(r.itens[1].descricao,'Pagamento & serviço');a.deepEqual(r.saldo,{data:'2026-03-31',valor:9910})});
t('OFX em XML com marcas fechadas e quebras de linha',async()=>{const x='<?xml version="1.0"?>\n<OFX><STMTRS>\n<BANKACCTFROM>\n<BANKID>260</BANKID>\n<ACCTID>1</ACCTID>\n</BANKACCTFROM>\n<BANKTRANLIST>\n<STMTTRN>\n<TRNTYPE>CREDIT</TRNTYPE>\n<DTPOSTED>20260301</DTPOSTED>\n<TRNAMT>7.5</TRNAMT>\n<FITID>a</FITID>\n<NAME>Loja</NAME>\n</STMTTRN>\n</BANKTRANLIST></STMTRS></OFX>';const r=await I.ler(enc(x),'e.ofx');a.equal(r.cod,260);a.equal(r.itens[0].valor,750);a.equal(r.itens[0].descricao,'Loja')});
t('CNAB 240: extrato com conferência de saldo e lançamento futuro do Itaú',async()=>{
  const E=(v,dc,h,t='1',b='341')=>reg(240,[[1,b],[4,'00013'],[14,'E'],[15,t],[143,'10032026'],[151,z(v,18)],[169,dc],[177,h],[235,'000123']]),lote=(b='341')=>reg(240,[[1,b],[4,'00011'],[10,'04'],[59,z(567,12)],[143,'01032026'],[151,z(10000,18)],[169,'C']]),fim=v=>reg(240,[[1,'341'],[4,'00015'],[143,'31032026'],[151,z(v,18)],[169,'C']]);
  const ok=[h240('341'),lote(),E(5000,'C','PIX RECEBIDO'),E(2000,'D','TARIFA'),E(900,'D','FUTURO','5'),fim(13000)].join('\r\n');let r=await I.ler(enc(ok),'x.ret');a.deepEqual(r.itens.map(i=>[i.data,i.valor]),[['2026-03-10',5000],['2026-03-10',-2000]]);a.equal(r.outros,1);a.deepEqual(r.avisos,[]);a.deepEqual(r.saldo,{data:'2026-03-31',valor:13000});
  r=await I.ler(enc(ok.replace(fim(13000),fim(13001))),'x.ret');a.equal(r.avisos.length,1);
  r=await I.ler(enc(ok.replace(/\r\n/g,'')),'x.ret');a.equal(r.itens.length,2)});
t('CNAB 240: cobrança só com liquidações, e pagamentos efetivados',async()=>{
  const T=(m,d)=>reg(240,[[1,'756'],[4,'00013'],[14,'T'],[16,m],[38,'NN'+d],[59,d],[74,'10032026'],[82,z(50000,15)],[149,'CLIENTE AURORA'],[199,z(250,15)]]),U=(m,v)=>reg(240,[[1,'756'],[4,'00013'],[14,'U'],[16,m],[78,z(v,15)],[93,z(v?v-250:0,15)],[138,'10032026'],[146,'11032026']]);
  let r=await I.ler(enc([h240('756'),T('02','A1'),U('02',0),T('06','A2'),U('06',51000)].join('\n')),'c.ret');const c=r.itens.find(i=>i.tipo==='cobranca'),x=r.itens.find(i=>i.tipo==='tarifa');a.equal(r.outros,1);a.deepEqual([c.data,c.valor,c.titulo,c.documento,c.vencimento],['2026-03-11',51000,50000,'A2','2026-03-10']);a.deepEqual([x.valor,x.descontada],[-250,true]);
  const A=(o,v)=>reg(240,[[1,'001'],[4,'00013'],[14,'A'],[44,'FORNECEDOR'],[74,'77'],[94,'10032026'],[120,z(v,15)],[155,'00000000'],[163,z(0,15)],[231,o]]),J=reg(240,[[1,'001'],[4,'00013'],[14,'J'],[18,'0'.repeat(44)],[62,'ENERGIA'],[145,'12032026'],[153,z(700,15)],[231,'00']]),J52=reg(240,[[1,'001'],[4,'00013'],[14,'J'],[18,'52'],[20,'1'.repeat(16)],[231,'00']]);
  r=await I.ler(enc([h240('001'),A('00',3000),A('BD',4000),J,J52].join('\n')),'p.ret');a.deepEqual(r.itens.map(i=>[i.descricao,i.valor]),[['FORNECEDOR',-3000],['ENERGIA',-700]]);a.equal(r.outros,1)});
t('CNAB 400: posições próprias de cada banco',async()=>{
  const um=async(b,cs)=>(await I.ler(enc([h400(b),reg(400,cs),reg(400,[[1,'9']])].join('\r\n')),'x.ret')),pd=[[1,'1'],[109,'06'],[111,'100326'],[117,'DOC1'],[147,'100326'],[153,z(50000,13)],[254,z(50000,13)]];
  for(const b of ['341','237','033','422','336','041']){const r=await um(b,[...pd,[296,'110326']]);a.equal(r.itens[0].data,'2026-03-11',b);a.equal(r.itens[0].valor,50000,b);a.equal(r.itens[0].documento,'DOC1',b)}
  a.equal((await um('748',[...pd,[329,'20260312']])).itens[0].data,'2026-03-12');
  a.equal((await um('707',pd)).itens[0].data,'2026-03-10');
  a.equal((await um('104',[...pd,[109,'21'],[294,'130326']])).itens[0].data,'2026-03-13');
  a.equal((await um('104',pd)).itens.length,0);
  const bb=await um('001',[[1,'7'],...pd.slice(1),[64,'12345678901234567'],[176,'110326'],[182,z(300,7)],[306,z(49700,13)]]);a.equal(bb.itens[0].nosso,'12345678901234567');a.deepEqual(bb.itens.map(i=>i.valor),[50000,-300]);a.equal(bb.itens[1].descontada,true);
  const it=await um('077',[[1,'1'],[90,'06'],[92,'100326'],[98,'D9'],[119,'100326'],[125,z(50000,13)],[160,z(50500,13)],[173,'110326'],[182,'FULANO']]);a.deepEqual([it.itens[0].data,it.itens[0].valor,it.itens[0].titulo],['2026-03-11',50500,50000]);
  a.equal((await um('341',[...pd,[267,z(800,13)]])).itens[0].valor,50800);a.equal((await um('341',[...pd,[254,z(50800,13)],[267,z(800,13)]])).itens[0].valor,50800);
  a.equal((await um('341',[...pd,[176,z(200,13)],[254,z(49800,13)]])).itens[0].valor,50000);
  a.equal((await um('208',[...pd,[296,'110326']])).avisos.length,1)});
t('remessa, cartão, texto qualquer e várias contas são recusados',async()=>{for(const [s,re] of [[h400('341','1')+'\n'+reg(400,[[1,'1'],[400,'1']]),/remessa/],[h240('001','1')+'\n'+reg(240,[[8,'3'],[240,'1']]),/remessa/],['<OFX><CCSTMTRS></CCSTMTRS></OFX>',/cartão/],['bom dia',/não reconhecido/],['',/vazio/]])await a.rejects(I.ler(enc(s),'x.txt'),re)});
t('CSV e ZIP',async()=>{const c='Data,Valor,Identificador,Descrição\n10/03/2026,-12.50,id1,"Compra, loja"\n';let r=await I.ler(new Uint8Array(Buffer.from(c)),'n.csv');a.equal(r.cod,260);a.deepEqual([r.itens[0].valor,r.itens[0].descricao],[-1250,'Compra, loja']);
  const n=Buffer.from('n.csv'),raw=Buffer.from(c),d=zlib.deflateRawSync(raw),lh=Buffer.alloc(30),ch=Buffer.alloc(46),e=Buffer.alloc(22);lh.writeUInt32LE(0x04034b50);lh.writeUInt16LE(n.length,26);ch.writeUInt32LE(0x02014b50);ch.writeUInt16LE(8,10);ch.writeUInt32LE(d.length,20);ch.writeUInt32LE(raw.length,24);ch.writeUInt16LE(n.length,28);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(1,10);e.writeUInt32LE(30+n.length+d.length,16);
  r=await I.ler(new Uint8Array(Buffer.concat([lh,n,d,ch,n,e])),'n.zip');a.equal(r.itens[0].valor,-1250)});
t('concilia, não importa duas vezes e aprende a categoria',async()=>{
  const D=base(),r=await I.ler(enc(OFX(TR('1','20260310','500.00','PIX CLIENTE AURORA')+TR('2','20260311','-80.00','LOJA 123')+TR('3','20260312','-30.00','SAQUE')+TR('4','20260312','-9.90','TARIFA PIX')+TR('5','20270101','5.00','futuro'))),'e.ofx');
  D.lancamentos=[L({id:'outro',vencimento:'2026-03-09'}),L({id:'certo',contatoId:'k',vencimento:'2026-03-05'}),L({id:'saque',tipo:'despesa',valor:3000,pagamento:'2026-03-11',categoria:'d-outras'})];
  const i=I.conciliar(D,r,'c','2026-12-31');a.deepEqual(i.map(x=>x.acao),['baixa','novo','ja','novo','pular']);a.equal(i[0].alvo,'certo');a.equal(i[3].categoria,'d-bancarias');
  a.throws(()=>I.operacoes(D,i,'c',{},()=>'n'),/categoria/);let k=0;i[1].categoria='d-materiais';const o=I.operacoes(D,i,'c',{},()=>'n'+k++);a.deepEqual([o.baixas,o.novos],[1,2]);
  for(const x of o.ops){D.lancamentos=D.lancamentos.filter(l=>l.id!==x.id).concat({...x.dado,id:x.id})}
  a.ok(I.conciliar(D,r,'c','2026-12-31').every(x=>x.acao==='ja'||x.acao==='pular'));a.equal(C.saldos(D,'2026-12-31').contas.c,100000+50000-8000-3000-990);
  const r2=await I.ler(enc(OFX(TR('9','20260312','-80.00','LOJA 456'))),'f.ofx'),j=I.conciliar(D,r2,'c','2026-12-31')[0];a.equal(j.acao,'novo');a.equal(j.categoria,'d-materiais')});
t('dois movimentos idênticos no mesmo arquivo são preservados',async()=>{const D=base(),r=await I.ler(enc(OFX(TR('1','20260310','-5.00','PASSAGEM')+TR('1','20260310','-5.00','PASSAGEM'))),'e.ofx');a.equal(new Set(r.itens.map(i=>i.chave)).size,2);a.deepEqual(I.conciliar(D,r,'c','2026-12-31').map(i=>i.acao),['novo','novo'])});
t('crédito único do extrato reconhece os boletos já baixados; transferência aparece nas duas contas',async()=>{
  const D=base();D.lancamentos=[L({pagamento:'2026-03-10',importId:'cob|a'}),L({valor:20000,pagamento:'2026-03-10',importId:'cob|b'})];
  let r=await I.ler(enc(OFX(TR('1','20260310','700.00','LIQ COBRANCA')+TR('2','20260311','-100.00','TED'))),'e.ofx'),i=I.conciliar(D,r,'c','2026-12-31');a.equal(i[0].acao,'ja');i[1].acao='transf';i[1].alvo='d';
  const o=I.operacoes(D,i,'c',{},()=>'t1');D.lancamentos.push({...o.ops[0].dado,id:'t1'});r=await I.ler(enc(OFX(TR('7','20260311','100.00','TED RECEBIDA'))),'g.ofx');a.equal(I.conciliar(D,r,'d','2026-12-31')[0].acao,'ja')});
t('Cora: código 403 no OFX e colunas próprias no CSV; crédito do sócio já registrado não duplica',async()=>{
  const r=await I.ler(enc(OFX(TR('1','20260310','500.00','PIX RECEBIDO')).replace('0341','0403')),'e.ofx');a.equal(I.banco(r.cod),'Cora');const D=base();D.socios=[{id:'s'}];D.retiradas=[{id:'r',socioId:'s',natureza:'integralizacao',valor:50000,data:'2026-03-10',contaId:'c'}];a.equal(I.conciliar(D,r,'c','2026-12-31')[0].acao,'ja');
  const v=await I.ler(new Uint8Array(Buffer.from('Data,Transação,Tipo Transação,Identificação,Valor\n10/03/2026,Pix enviado,DÉBITO,Fulano,20.00\n')),'c.csv');a.deepEqual([v.cod,v.itens[0].valor,v.itens[0].descricao],[403,-2000,'Pix enviado Fulano'])});

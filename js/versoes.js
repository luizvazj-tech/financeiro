// Histórico de versões do sistema. A primeira entrada é a versão em uso.
const VERSOES = [
  { v: '1.8.0', data: '2027-01-01', titulo: 'Versão consolidada', itens: [
    'Arquivo único com o cadastro da empresa, os sócios conforme o aditivo, o capital efetivamente pago e todos os documentos.',
    'A integração preenche o que falta, não substitui o que já foi preenchido e não duplica documentos nem depósitos.',
    'Sócios mostra só o capital pago, sem a coluna do valor declarado no contrato.'] },
  { v: '1.7.0', data: '2026-12-31', titulo: 'Dashboards no Painel', itens: [
    'Painel com quatro visões: geral, clientes e cobranças, sócios e capital, caixa e investimentos.',
    'Integralização do capital por sócio, inadimplência, receita por cliente e evolução dos investimentos.',
    'Com poucos lançamentos, cada quadro informa o que falta e abre o cadastro correspondente.'] },
  { v: '1.6.5', data: '2026-12-31', titulo: 'Menu em uma linha', itens: [
    'No computador, os 15 menus ficam lado a lado, em uma só linha, com nomes curtos para Caixa, Extratos e Regimes.'] },
  { v: '1.6.4', data: '2026-12-31', titulo: 'Importação mais clara', itens: [
    'Lançamento preparado pode ser aberto por link, sem arquivo, para simples confirmação.',
    'Botão em Sócios para corrigir o capital que o contrato declara pago e ninguém pagou.',
    'Botão Restaurar arquivo no topo de Configurações, sem filtro de extensão, que em celulares podia ocultar o arquivo.',
    'Recusas e erros de importação aparecem em janela, com o motivo, e não em aviso passageiro.',
    'Concluída a importação do capital, o sistema abre a página Sócios.'] },
  { v: '1.6.3', data: '2026-12-31', titulo: 'Atualização automática da página', itens: [
    'A página confere se há versão nova ao abrir, ao voltar a ela e antes de ler um arquivo, e se atualiza sem perder dados.',
    'A recusa de um arquivo informa o nome dele, a versão em uso e o motivo.',
    'A correção do capital aplica os valores do aditivo a quem restaurou a primeira cópia dos sócios.'] },
  { v: '1.6.1', data: '2026-12-31', titulo: 'Capital efetivamente pago', itens: [
    'O capital integralizado mostra somente o que foi pago; o valor declarado no contrato aparece à parte.',
    'Aviso em Sócios quando o contrato declara mais do que foi pago.',
    'O arquivo de inclusão corrige o capital, traz o cadastro dos sócios se faltar e não duplica o depósito.'] },
  { v: '1.6.0', data: '2026-12-31', titulo: 'Depósito de sócio por arquivo', itens: [
    'Inclusão de depósito de sócio com comprovante, sem substituir os dados existentes nem duplicar.',
    'Cora incluída entre os bancos reconhecidos na importação de extratos.'] },
  { v: '1.5.0', data: '2026-12-31', titulo: 'Importação de extratos', itens: [
    'Leitura de OFX, CNAB 240 (extrato, cobrança e pagamentos), CNAB 400 (cobrança) e CSV, inclusive em .zip.',
    'Conciliação antes de gravar: baixa em título aberto, novo lançamento, transferência ou já lançado.',
    'O mesmo movimento não entra duas vezes, e o saldo do banco é comparado com o do sistema.'] },
  { v: '1.4.0', data: '2026-12-31', titulo: 'Valores do aditivo nos sócios', itens: [
    'Os valores de alteração contratual podem constar do cadastro dos sócios antes do registro, com aviso na página Sócios.',
    'Um botão alterna entre os valores do aditivo e os registrados.'] },
  { v: '1.3.1', data: '2026-12-31', titulo: 'Endereço próprio', itens: [
    'Painel orienta a transferência dos dados para o endereço próprio.',
    'Lembrete semanal de cópia de segurança quando os dados ficam no navegador.'] },
  { v: '1.3.0', data: '2026-12-31', titulo: 'Identidade visual Mallora', itens: [
    'Cores, fonte, logotipo e menu no mesmo padrão do sistema Gestão de Obras.',
    'Cópia de segurança passa a incluir os arquivos de Documentos.',
    'O sistema também funciona em endereço próprio, com os dados guardados no navegador.'] },
  { v: '1.2.0', data: '2026-12-31', titulo: 'Situação e versões de documentos', itens: [
    'Documentos com situação: pendente de assinatura, assinado ou registrado na Junta.',
    'Substituição do arquivo, com as versões anteriores guardadas.',
    'Alteração contratual atualiza o cadastro dos sócios somente quando marcada como registrada.'] },
  { v: '1.1.0', data: '2026-12-31', titulo: 'Dados societários', itens: [
    'Qualificação dos sócios, capital subscrito, integralizado e a integralizar, com prazo.',
    'Nova movimentação de sócio: integralização de capital.',
    'NIRE, registro na Junta Comercial, capital social e regras do contrato social nas configurações.'] },
  { v: '1.0.0', data: '2026-12-31', titulo: 'Primeira versão', itens: [
    'Painel com saldo, resultado, projeção de caixa e avisos.',
    'Receitas e despesas com parcelamento, baixa parcial, encargos por atraso e exportação.',
    'Cobranças recorrentes de clientes e despesas fixas, com geração sem duplicidade e reajuste anual.',
    'Movimentações dos sócios, com controle da retenção sobre lucros (Lei 9.250/1995, art. 6º-A).',
    'Investimentos e bens, com aportes, resgates, rendimentos e depreciação.',
    'Contas, transferências, fluxo de caixa projetado e orçamento anual.',
    'Comparativo anual entre Simples Nacional, lucro presumido e lucro real, com as regras de 2027 e simulações salvas.',
    'Documentos da empresa, com categorias, validade e aviso de vencimento.',
    'Relatórios gerenciais, apresentação em tela e em PDF, planilhas CSV.',
    'Configurações, trilha de auditoria, cópia de segurança e restauração.'] }
];

# Controle financeiro

Sistema interno de gestão financeira: receitas, despesas, cobranças recorrentes, sócios, investimentos, caixa, orçamento, relatórios, comparativo de regimes tributários e documentos.

É uma página estática, sem etapa de compilação, publicada como artefato no claude.ai, que fornece login, banco de dados (`db`), arquivos (`assets`) e downloads. Fora desse ambiente, a página abre apenas o modo de demonstração.

| Arquivo | Conteúdo |
|---|---|
| `js/core.js` | Regras de negócio (caixa, resultado, encargos, recorrências, retenções) |
| `js/regimes.js` | Simples Nacional, lucro presumido e lucro real, regras de 2027 |
| `js/dados.js` | Leitura e gravação no banco, desfazer e auditoria |
| `js/formularios.js` | Formulários e validações |
| `js/app.js` | Telas e ações |
| `js/graficos.js`, `js/pdf.js` | Gráficos e apresentação em PDF |
| `js/versoes.js` | Histórico de versões exibido no sistema |

Valores são guardados em centavos. Testes: `node --test testes/*.test.js`.

Dados reais e documentos da empresa ficam só no banco do sistema e não devem ser versionados aqui.

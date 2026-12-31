# Controle financeiro

Sistema interno de gestão financeira: receitas, despesas, cobranças recorrentes, sócios, investimentos, caixa, orçamento, relatórios, comparativo de regimes tributários e documentos.

É uma página estática, sem etapa de compilação, publicada como artefato no claude.ai, que fornece login, banco de dados (`db`), arquivos (`assets`) e downloads. Fora desse ambiente (site estático no Render, diretório de publicação `./`), `js/local.js` oferece as mesmas interfaces com os dados no navegador (IndexedDB); a transferência entre os dois é feita pela cópia de segurança.

Identidade visual: variáveis no início de `estilo.css`, no padrão do sistema Gestão de Obras (marinho, azul e dourado; Public Sans).

| Arquivo | Conteúdo |
|---|---|
| `js/core.js` | Regras de negócio (caixa, resultado, encargos, recorrências, retenções) |
| `js/regimes.js` | Simples Nacional, lucro presumido e lucro real, regras de 2027 |
| `js/dados.js` | Leitura e gravação no banco, desfazer e auditoria |
| `js/importar.js` | Leitura de OFX, CNAB 240, CNAB 400 e CSV e conciliação; posições por banco em `L400` |
| `js/local.js` | Banco, arquivos e downloads no navegador, para uso fora do claude.ai |
| `js/formularios.js` | Formulários e validações |
| `js/app.js` | Telas e ações |
| `js/graficos.js`, `js/pdf.js` | Gráficos e apresentação em PDF |
| `js/versoes.js` | Histórico de versões exibido no sistema |

Valores são guardados em centavos. Testes: `node --test testes/*.test.js`.

Dados reais, extratos bancários e documentos da empresa ficam só no banco do sistema e não devem ser versionados aqui.

A cada versão, atualize também o `?v=` dos arquivos em `index.html`; o teste `core.test.js` confere se coincide com `js/versoes.js`.

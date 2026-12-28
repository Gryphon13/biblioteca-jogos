# Universo Gryphon

Leia [as decisões](docs/DECISOES.md) primeiro. Veja também o [manual](docs/MANUAL.md) e o [roteiro de recuperação](docs/RECUPERACAO.md).

- Preserve as palavras de Fábio. Lembrete não publica. Não aprove, envie, impulsione, contrate ou publique conteúdo editorial sem autorização explícita.
- Nunca inclua chaves, dados de leitores, ZIPs privados ou rascunhos em arquivos públicos. Use dados fictícios e serviços simulados nos testes. Não ensaie recuperação em produção.
- Mudou o banco? Atualize `banco/`, confira o exportador e rode `node tests/esquema.mjs /caminho/dist/index.js` no PostgreSQL descartável.
- Rode `bash tests/verificar.sh /caminho/dist/index.js` com PGlite 0.3.14. Para a interface, rode `node tests/navegacao.mjs local mobile` (inclui Contraponto e Central), depois `node tests/navegacao.mjs local mobile auditoria 390` e repita com `desktop auditoria 1366`. Só o modo `auditoria` verifica se **Publicar agora** exige confirmação. Mantenha os envios simulados e execute uma navegação por vez na porta 8907.
- Confira importações, `?v=`, `sw.js`, guias e decisões. Registre limites dos testes. Não sobrescreva trabalho alheio nem reescreva histórico.

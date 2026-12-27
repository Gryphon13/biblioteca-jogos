# Segurança do Universo Gryphon

## Escopo atual

O site público funciona em https://www.universogryphon.com.br/ e aceita o domínio sem www. O endereço https://nogrifo.com.br/ resolve atalhos. GitHub Pages entrega a interface e arquivos públicos. A edição de notícias, agenda e preços usa a ramificação `edicoes`. Os endereços antigos podem continuar circulando.

O cadastro está aberto com confirmação por e-mail no Supabase Auth. A revisão de setembro de 2026 descrevia outra versão. Seus resultados históricos permanecem no Git e não certificam o serviço atual.

## Acesso e dados

| Perfil | Acesso previsto |
| --- | --- |
| Visitante | Lê fichas publicadas, jogos pela tabela `game_cards`, conteúdo aprovado, preços e imagens públicas. Pode compartilhar e guardar metas no navegador. |
| Conta confirmada | Também pode enviar contribuições, avaliações e comentários sujeitos às regras de moderação. |
| Proprietário | Gerencia acervo, importações, rascunhos, aprovações, canais, divulgação, links, estatísticas e exportações privadas. |

O banco aplica permissões, políticas por linha e validações. As funções de servidor devem conferir a identidade, o papel ou a autorização específica da rotina antes de operações privilegiadas. Ocultar controles na tela é apenas uma conveniência da interface. A chave publicável em `boot.js` identifica o projeto.

As capas públicas podem ser abertas por quem tiver o endereço. Não inclua anotações pessoais, apelidos privados dos grupos, contatos, credenciais, cópias de recuperação ou dados de visitantes em arquivos do site. O histórico do Git pode conter registros anteriores à separação da visão pública. Proteja o perfil do navegador, onde a sessão é armazenada. Use um perfil de navegador exclusivo para administrar o site. Sair encerra o acesso, mas pode deixar dados da biblioteca no aparelho. Não limpe dados com sincronização pendente.

## Serviços e automações

- A consulta de metadados `ug-link-preview` valida a sessão e o identificador do proprietário antes de acessar endereços públicos. Usa HTTPS sem encaminhar credenciais, limita o tempo e a leitura e confere o destino de cada redirecionamento das matérias. Quando a resolução de nomes local falha, consulta o DNS da Cloudflare apenas com o domínio. Não grava dados nem publica links.

- As funções em `supabase/functions` atendem contato, importações, sincronização do Contraponto, avisos, Instagram, canais, monitoramento, preços e backup. Publicações e envios reais exigem o fluxo editorial correspondente. Teste com dados simulados e sem chamadas de envio.
- O agendador do Postgres executa rotinas privadas. O disparo do portal usa o segredo `ug_portal_actions` do Vault com acesso somente a Actions para escrita neste repositório. O GitHub mantém horários de reserva. Nunca registre cabeçalhos de autenticação, códigos de login ou segredos em mensagens, logs ou URLs.
- Ao ajustar funções com acesso privilegiado, revise permissões de execução, caminhos de busca e os papéis das tarefas agendadas. Mantenha RLS nas tabelas privadas e teste também com os perfis públicos.
- Mantenha a CSP do `index.html`, valide destinos dos atalhos e trate conteúdo externo como dados. Revise domínios, redirecionamentos e limites de resposta dos coletores. O cache do `sw.js` deve conter apenas recursos públicos permitidos.

## Relatar um incidente

Se o site estiver fora do ar, o responsável deve usar os canais de recuperação dos provedores e o contato alternativo do inventário privado. Leitores podem escrever para universogryphon@gmail.com sem dados confidenciais.

Use **Fale com o Gryphon** no site para enviar uma descrição sem segredos, com horário, página e passos mínimos. Não exponha dados pessoais em uma issue pública. Em caso de credencial exposta, revogue ou substitua a credencial na origem, confira os registros do serviço e revise os acessos. Remover um arquivo de uma versão não limpa cópias anteriores.

Veja também o [plano de recuperação](docs/RECUPERACAO.md).

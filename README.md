# Universo Gryphon

**[Manual do site e recuperação](docs/MANUAL.md)** · [Histórico diário](https://github.com/Gryphon13/biblioteca-jogos/tree/historico) · [Rotinas e falhas](https://github.com/Gryphon13/biblioteca-jogos/actions)

Na capa, **Grifo nosso** destaca uma obra até a próxima troca. As anteriores ficam no **Arquivo de grifos**. A seleção pessoal continua em **Na mira do Grifo**. Em **Games**, use Indies, Biblioteca, Agenda e Ofertas. Em **Coleções**, escolha Jogos, LPs, Leituras ou Board games.

Entre na conta proprietária e abra **Curadoria e aprovações** para revisar rascunhos, cadastrar obras, trocar a escolha, aprovar ou remover contribuições. Para inserir uma edição, edite a ficha existente e acrescente uma linha em Edições. Para fixar uma notícia, use o botão junto da manchete. As indicações ganham a opção de classificação por nota quando alguma obra atinge três votos aprovados.

## No Grifo

Em **Curadoria → Central de links**, crie um atalho permanente ou uma campanha com data final opcional. Escolha uma seção, obra ou texto publicado. O nome do atalho é permanente. Para usar outra grafia, abra os detalhes e escolha **Criar outro atalho**. Você pode trocar o destino ou pausar o link sem apagar a contagem de aberturas.

Escolha o canal antes de copiar e use **Comparar origens** para conferir os resultados. A contagem é de aberturas, não de pessoas. O QR Code tem origem própria e pode ser baixado em PNG. A divulgação gera atalhos para pautas salvas e continua dependendo de aprovação.

**Integrações** acompanha o domínio curto e os destinos. Enquanto o domínio estiver indisponível, a Central gera novos links pelo endereço do Universo Gryphon. Esses links continuam válidos depois da ativação. Ambos os formatos precisam de JavaScript. Atalhos criados na Central são resolvidos pela página de endereço desconhecido do GitHub Pages e podem não mostrar uma prévia em aplicativos de mensagem.

## Biblioteca de jogos

Site estático para GitHub Pages. O catálogo inicial reúne os títulos que consegui identificar com segurança razoável nas fotos. Cada jogo em cada plataforma é um registro independente. Revise os títulos, acrescente os ausentes e ajuste o formato físico/digital: uma foto da biblioteca da PSN não comprova, sozinha, qual licença é sua.

## Usar antes da publicação

Abra a pasta com um servidor local. Clicar diretamente no arquivo HTML pode impedir o navegador de carregar `data/games.json`. O catálogo funciona e salva neste navegador, mesmo antes de configurar a nuvem. O indicador no topo mostra quando a sincronização estiver ativa.

## Ativar sincronização

1. Crie um projeto em [Supabase](https://supabase.com/).
2. No SQL Editor, execute `supabase.sql`.
3. A URL do projeto e a chave **publishable** ficam em `boot.js`. Se mudar de projeto, atualize esses dois valores ali. Nunca coloque a chave `secret` ou `service_role` no site.
4. Em **Authentication → URL Configuration**, informe a URL final do GitHub Pages em **Site URL** e **Redirect URLs**. O link de acesso por e-mail precisa voltar para essa URL.
5. Publique no GitHub Pages. Entre pelo botão **Sincronizar**. A primeira conexão envia o catálogo inicial e suas alterações locais para sua conta.

No Universo Gryphon, aplique também `universo.sql` após a configuração original. A conta proprietária edita o acervo em **Minha conta → Curadoria e aprovações**. Visitantes recebem fichas sem anotações privadas. Contas com e-mail confirmado enviam sugestões e avaliações para aprovação. O Supabase envia o link e o código de uso único pela Brevo. Os modelos de confirmação e acesso usam `{{ .ConfirmationURL }}` e `{{ .Token }}`. A chave SMTP é configurada apenas no painel. Renove-a antes do vencimento ou após expiração por inatividade e atualize o campo de senha no Supabase. Para retornar ao modo de prévia, desative `communityEmail` e bloqueie novos cadastros no painel. As capas enviadas usam um bucket público e ficam acessíveis por link; não envie fotos privadas inteiras. As fotos originais em `fotos-consulta` não precisam ser publicadas. Antes de criar o repositório público, mova essa pasta para fora do repositório ou mantenha-a ignorada pelo Git.

## Publicar no GitHub Pages

Crie um repositório para esta pasta, envie os arquivos e, nas configurações do repositório, abra **Pages → Build and deployment → Deploy from a branch**. Escolha a branch principal e a pasta **/(root)**. A pasta `fotos-consulta` é ignorada por `.gitignore`.

## Capas

No editor de cada jogo, informe uma URL HTTPS, escreva um caminho para uma imagem colocada em `covers/`, ou envie um JPG/PNG/WebP depois de entrar na conta. As fotos originais não são usadas como capas automaticamente porque várias incluem cômodos e metadados de localização; os recortes também não são nítidos o bastante para vários jogos.

## Dados

A lista inicial está em `data/games.json`. Após o primeiro acesso, as edições são salvas no navegador e, quando a conta estiver configurada e conectada, no Supabase. O site nunca envia suas fotos originais. Uma entrada de PlayStation e outra de Switch do mesmo jogo podem ter notas e progresso diferentes.

## Troféus

`data/trophies.json` guarda, para cada jogo de PlayStation, os troféus obtidos e o total, também separados em platina, ouro, prata e bronze. As contagens foram conferidas no perfil público [PSNProfiles (Gryphon_13)](https://psnprofiles.com/Gryphon_13) em 17/12/2026; tempo jogado e datas de última sessão existentes vêm do [Exophase (Gryphonn)](https://www.exophase.com/user/Gryphonn/). Para atualizar, peça uma nova importação. Os campos de troféus no editor continuam disponíveis para anotações manuais. Capas desses jogos, em `covers/`, vêm das imagens das listas de troféus. As demais capas (`covers/rawg-*.jpg`) vieram do [RAWG](https://rawg.io/), cujo plano gratuito exige o link de crédito que fica no rodapé do site.

## Versões do mesmo jogo

Com **Versões juntas** (padrão), o mesmo jogo em vários consoles da mesma plataforma aparece num único card, com um botão para cada versão. Cada versão continua com status, nota e anotações próprios. **Versões separadas** volta a mostrar um card por versão.

## Classificação rápida

O botão **Classificar rapidamente** (só para o proprietário) mostra um jogo por vez entre os que ainda estão sem console, sem formato ou "Para organizar". Na mesma tela dá para marcar console, formato, status, prioridade, nota, campanha, expansões, impressões e escrever anotações. Tudo é salvo na hora; o próximo jogo só abre quando você toca em **Próximo**.

Em todo o site (classificação rápida e editor), tocar numa opção já marcada desmarca, inclusive as estrelas da nota.

## Backup

Em **Minha conta → Backup do Universo Gryphon**, a conta proprietária pode baixar o ZIP com o conteúdo sincronizado e as planilhas. Os botões JSON e CSV logo abaixo continuam exclusivos da biblioteca de jogos. O [manual](docs/MANUAL.md#cópia-pessoal) explica como abrir, conferir e recuperar os arquivos.

O diário público contém apenas referências do GitHub. Os arquivos pessoais permanecem fora do Git.

## Segurança

Veja [SECURITY.md](SECURITY.md) para a revisão OWASP Top 10, os testes feitos e o que é público de propósito.

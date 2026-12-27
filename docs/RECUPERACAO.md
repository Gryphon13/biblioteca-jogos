# Quando algo der errado

[Manual ilustrado](MANUAL.md) · [Como funciona](FUNCIONAMENTO.md) · [Reinstalação técnica](#instalação-em-banco-vazio) · [Teste do ZIP](#ensaio-integrado)

## Primeiros cinco minutos

1. Pare de repetir a ação que falhou, principalmente uma publicação ou envio. Confira se alguém já recebeu ou se a postagem já existe.
2. Anote a hora de Brasília, tela, aparelho e última coisa que funcionou. Se tirar uma foto da tela, cubra contatos e dados privados antes de compartilhar.
3. Preserve o aparelho onde estava editando. Não limpe o navegador, desinstale aplicativos ou apague arquivos.
4. Abra uma janela privada e compare o que está público. Se ainda entrar na sua conta, veja **Curadoria → Integrações**.
5. Guarde uma cópia do estado atual e mantenha separada a última cópia boa. Avise quem vai ajudar se havia texto sem salvar ou envio em andamento.

**Se alguém obteve acesso indevido**, use um aparelho confiável e a recuperação oficial da conta afetada. Revogue sessões e credenciais expostas. Confira alterações e destinatários. Não envie códigos de acesso, ZIP ou senhas em chamados públicos. Veja [segurança](../SECURITY.md).

## Perdi um jogo ou um texto

- **Jogo:** se ainda houver aviso, use **Desfazer**. Depois, anote o nome, console e horário. A planilha de jogos mostra os ativos. O arquivo completo conserva inclusive registros marcados como excluídos.
- **Texto:** volte à mesma conta, no mesmo navegador e aparelho. Confira a recuperação local, revisões e rascunhos. Compare antes de aceitar uma versão. A publicação pode ser mais antiga que a edição em andamento.
- **Para assistência:** localizar o identificador em cópia privada, comparar datas e versões com o registro atual e testar a correção isolada. Recuperar só o registro atingido, com autorização e uma cópia anterior. Não importar tudo para recuperar uma única nota.

## Trocar de Mac

1. No Mac antigo, abra **iCloud Drive → Universo Gryphon → Backups**. Compare a data com o último trabalho salvo. Se puder, [baixe também uma cópia pelo site](MANUAL.md#cópia-pessoal).
2. No aparelho novo, confirme que o arquivo terminou de baixar e abre. Confira um item recente e guarde uma segunda cópia privada independente do iCloud. A sincronização pode propagar uma exclusão.
3. Reinstale a rotina com assistência. Copiar os ZIPs não instala a tarefa automática. Preserve separadamente os documentos locais do Contraponto e do Obsidian.
4. Compare o novo arquivo com o dia esperado e abra uma cópia em outro aparelho. Só então considere apagar o Mac antigo.

O Mac verifica ao entrar na sessão e a cada hora cheia se falta a cópia das **22h de Brasília**. Se estiver desligado, a próxima execução usa os dados que encontrar ao voltar. Podem existir duas cópias na mesma data, por exemplo uma pela manhã e outra às 22h. Não escolha apenas pelo nome.

**Para quem instala:** confirme o Python usado por [instalar.py](../mac/instalar.py), iCloud e permissões. A chave de leitura fica em `~/Library/Application Support/Universo Gryphon/backup.key`, com acesso só do usuário. Na substituição, gerar localmente 32 bytes aleatórios em hexadecimal e configurar somente o resumo SHA-256 da sequência sem quebra de linha no módulo privado de dispositivo de `ug-backup`. O [módulo público](../supabase/functions/ug-backup/device.js) vem vazio. A troca desativa a chave antiga. Não publicar a chave nem a cópia privada do módulo.

Execute `python3 mac/instalar.py` **somente no Mac que assumirá a tarefa**. Ele substitui a instalação local e inicia o agente `br.gryphon.acervo`. Compare a cópia instalada com [acervo.py](../mac/acervo.py). Confira a hora de `resultado.json`, `execucao.log` e `erros.log`. Um sucesso anterior pode continuar registrado após uma falha mais recente. Confirme a próxima execução devida e a sincronização do arquivo. Só então retire o agente br.gryphon.acervo do início da sessão do Mac antigo e confira que não voltou a rodar. Preserve os ZIPs já feitos.

## Notícias ou preços

1. Compare uma notícia de duas fontes, depois a última data em **Integrações**. Se só uma falhou, verifique se a fonte ou o canal está ativo e se há publicação recente na origem.
2. Se várias falharam, confira [Atualizar Gryphon Games](https://github.com/Gryphon13/biblioteca-jogos/actions/workflows/portal.yml) e a última alteração de [edicoes/data](https://github.com/Gryphon13/biblioteca-jogos/tree/edicoes/data). Abrir um relatório não força uma coleta.
3. Se a edição está recente e a tela antiga, compare em outra janela e confira o cache. Em ofertas de uma única obra, verifique ISBN, plataforma, edição, loja e disponibilidade. Para preços físicos, conferir `ug-precos`, a tarefa de preços e o último resultado no banco.

## Perdi o acesso ou o site saiu do ar

| Problema | Primeiro passo | Como confirmar a volta |
|---|---|---|
| Só o login falha | Conferir endereço digitado, lixo eletrônico, serviço de acesso do Supabase, retorno para o domínio correto e e-mail transacional. | Uma entrada autorizada abre a conta correta. Em janela privada sem login, a Curadoria permanece protegida. |
| Site antigo após atualização | Comparar a implantação em Pages com a versão esperada e testar sem sessão. Se necessário, preparar uma correção a partir do último dia bom em separado. | Conferir página inicial, busca, ficha e link antigo. Evitar apagar o histórico. |
| GitHub inacessível | Usar recuperação da conta e códigos de emergência guardados fora do Mac. Preservar os repositórios locais antes de sincronizar. | Conferir proprietário, histórico, permissões das duas origens, Pages e rotinas. |
| Domínio vencido ou errado | Verificar os dois domínios no Registro.br, datas, responsável, servidores de nomes e os registros na zona responsável pelo DNS. Guardar a configuração antes de editar. | Conferir HTTPS com e sem www no site principal, domínio curto, cartão antigo e autenticação do e-mail. |
| No Grifo falhou | Usar o endereço completo da publicação. Consultar [geração de prévias](FUNCIONAMENTO.md#no-grifo-e-prévias), depois [Cartões do No Grifo](https://github.com/Gryphon13/nogrifo/actions). | Testar um endereço antigo, um dinâmico, uma página com foto e um endereço inexistente. |
| Supabase indisponível | Suspender edições e envios. Verificar o serviço e os pontos de restauração existentes. Guardar o ZIP antes de qualquer tentativa. | Só trocar o destino depois de validar o ambiente separado e conciliar dados posteriores à cópia. |

### Renovar acessos sem repetir publicações

1. Identificar o consumidor que falhou. O acesso do Mac ao Git, a permissão de iniciar rotinas, a autenticação do e-mail e as duas contas do Instagram são independentes.
2. No GitHub, verificar **Settings → Developer settings → Personal access tokens** da conta. Para a automação, gerar ou renovar o acesso restrito ao repositório correto com permissão de escrita em Actions. Registrar o prazo no inventário privado. Guardar no Vault do projeto, em `ug_portal_actions` para portal/prévias ou `ug_nogrifo_actions` para cartões. Nunca usar esse valor no navegador do site.
3. Para a cópia local do código, recuperar o acesso do gerenciador de credenciais do Mac. Validar a leitura com `git ls-remote origin refs/heads/main`. Essa leitura não comprova permissão de disparo. Conferir o próximo ciclo normal no histórico da automação. Não disparar publicação apenas para testar.
4. Na Meta, identificar o perfil de leitura profissional e o perfil de publicação do Universo Gryphon. Reautorizar o perfil necessário pelo aplicativo autorizado, rever validade, permissões e vínculo do identificador. Conferir o acesso efetivamente escolhido pela [função](../supabase/functions/ug-instagram/index.js), inclusive credencial renovada e estado de `ug_ig_access`. Verificar a última tentativa e o prazo do acesso renovado automaticamente. Se falhar, reautorizar o perfil afetado, conferir o identificador e a leitura antes de retomar. Não substituir só a variável inicial e presumir que a renovação funcionou.
5. Validar identidade e prazo em leitura, consultar Integrações e conferir o próximo ciclo. Nenhuma publicação de teste. Revogar o acesso substituído depois de validar, ou imediatamente em caso de vazamento.

### Brevo e Carta do Grifo

[Conferir o remetente, a caixa de resposta e o fluxo da Carta](CONSULTA.md#carta-do-grifo).

1. Manter envios pausados. Conferir domínio, autenticação, remetente e registros DNS indicados na conta Brevo. Preservar registros de outros serviços. Conferir separadamente o SMTP do login, o remetente de avisos e o da Carta.
2. Para mudar o remetente da Carta, manter `private.ug_letter_sender.authenticated` falso, validar o novo endereço na Brevo e revisar o endereço na [função](../supabase/functions/ug-carta/index.js), na linha privada e na validação SQL. Conferir também o endereço de resposta. `UG_SENDER` sozinho não muda a Carta.
3. Conferir a lista exclusiva e a permissão de contatos. Endereços ficam na Brevo. O banco guarda referências, vínculos, datas, confirmações, cancelamento e entregas. Só uma cópia protegida separada do banco pode trazer esses registros de volta. Não anexar assinantes ao ZIP do acervo.
4. Reconciliar inscrições, cancelamentos e entregas antes de retomar. Antes da migração, conferir no painel de backup do banco a data disponível e a retenção. Em restauração protegida à parte, conferir referências, recibos e cancelamentos válidos sem reativar a entrega. Se só existe a lista da Brevo, manter a Carta suspensa até restabelecer confirmação e cancelamento válidos. Uma troca da chave de serviço exige revisar referências e confirmações em andamento.
5. Conferir por leitura o relatório de cota, a edição, os recibos e o resultado de cada tentativa. O estado do formulário pode ficar guardado por dez minutos. Só liberar a linha de remetente após verificação. **Retomar pendentes** vale para reservas da edição original. Resultado incerto exige investigação. Não iniciar nova edição para repetir o lote.

## O que guardar separadamente

| Cópia | Cobertura e limites |
|---|---|
| ZIP privado do acervo | `universo.json` é a referência. Inclui jogos, fichas, rascunhos, revisões, edições, imagens de ensaios, objetos de covers, cadastro de grupos e parte do histórico editorial. Os oito CSVs se sobrepõem. Grifo-nosso.csv corresponde à seleção histórica, não a todos os cartões atuais. |
| Cópia privada do banco e arquivos | Verificar se o plano dispõe de restauração e manter cópia protegida independente conforme o acesso disponível. Verificar separadamente contas, consentimentos, mensagens, métricas e objetos do armazenamento. Não pressupor que uma cópia inclui a outra. |
| Código e diário | Preservar `main`, `edicoes` e `historico` do site e `main` do No Grifo fora do GitHub. Conservar também domínios, configurações e inventário de acessos em local privado. |
| Aparelhos e serviços | Arquivos ainda locais, fotos originais, Obsidian, conta do Instagram, Substack e mídias de terceiros não voltam pelo ZIP. Guardar separadamente o que for próprio. |

O ZIP não tem senha. Abra os CSVs em UTF-8, separador ponto e vírgula. Não publique ZIPs, dados pessoais ou o inventário preenchido. Use o [modelo vazio](INVENTARIO-MODELO.md) fora do repositório.

**Cópia do código:** para cada repositório público, faça um clone novo com `git clone --mirror URL PASTA.git` em uma pasta privada vazia. Execute `git -C PASTA.git fsck --full` e `git -C PASTA.git bundle create ../COPIA.bundle --branches` com nomes diferentes. Teste em pasta vazia com `git clone -b main COPIA.bundle cesta` e confira `git -C cesta branch -a`. Guarde uma cópia independente. Um espelho sincronizado sozinho pode reproduzir uma exclusão.

### Falta uma data no diário

Confira o [índice de datas](https://github.com/Gryphon13/biblioteca-jogos/tree/historico) e o último fechamento. O dia atual só entra depois da meia-noite de Brasília. Em Actions, abra **Histórico diário do Universo Gryphon** e confira o resultado da execução. Se necessário, use **Run workflow** na ramificação main e reveja o índice. A rotina recompõe até sete datas em falta por execução, inclusive entre dias existentes. Preserva os dias já fechados. Repita somente se ainda houver lacunas.

Sem nenhum registro, a execução começa pela véspera. Dias anteriores ao primeiro arquivo existente precisam de apuração manual pelo histórico do Git. Se o índice inteiro tiver sumido, recupere primeiro a ramificação historico da cópia independente.

## Instalação em banco vazio

**Sequência técnica oficial. Só em projeto novo, isolado e sem destinatários.** Os arquivos da raiz registram etapas históricas, exceto os dois complementos explicitamente listados abaixo. Não execute todos os SQLs em bloco. Nunca use o primeiro usuário cadastrado como critério de propriedade.

1. Usar PostgreSQL 17, papel administrativo, serviços Auth e Storage, papéis `anon`, `authenticated` e `service_role`. Isolar API, automações, rotas públicas e saída para provedores. Confirmar Vault, pg_net, pg_cron e extensão http no esquema `ug_dispatch`, criando o esquema antes da extensão.
2. Instalar [01-estrutura.sql](../banco/01-estrutura.sql). Rever privilégios padrão do provedor. O arquivo não traz dados de produção.
3. Em instalação real futura, parametrizar `projeto.invalid` em cópia privada de [02-funcoes.sql](../banco/02-funcoes.sql). Em teste, preservar o destino inerte. Conferir URLs e a preferência opcional `ug.obra_preferida`. Aplicar as funções e [03-regras.sql](../banco/03-regras.sql).
4. Aplicar [04-agenda.sql](../banco/04-agenda.sql) e confirmar **15 tarefas inativas**. Instalar [grifo-nosso.sql](../grifo-nosso.sql) e [previas-encadeadas.sql](../previas-encadeadas.sql), nessa ordem.
5. Confirmar por canal independente a conta verificada do proprietário no destino, conferir o identificador e cadastrar somente esse vínculo em `library_owner`. Validar com uma segunda conta sem privilégios. Recriar o armazenamento `covers`, formatos, limites e políticas. Restaurar os objetos com os nomes do manifesto e conferir tamanhos e resumos SHA-256. As políticas exigem que a pasta comece pelo identificador do dono. Se ele mudar, planejar a troca dos caminhos e das URLs, preservar os links anteriores e testar leitura, edição e remoção de uma cópia fictícia em ambiente isolado.
6. Antes de carregar os dados, preservar o estado original. Testar a ordem e os vínculos de [integral.mjs](../mac/integral.mjs) no ensaio descartável. Em migração assistida, tratar gatilhos que recriam mesas, filas e datas, respeitando chaves estrangeiras. Associar jogos e contribuições ao dono correto. Não criar autores fictícios para respostas sem comentário original. Não reativar ordens de publicação. Conferir restrições e revalidar permissões depois da carga.
7. Conferir registros únicos de `private.cp_health`, `private.ug_letter_health`, `private.ug_letter_sender` e `public.ug_link_service`. Iniciar sem autenticação declarada e sem indicar sucesso prévio. Conferir `ug_mira` e os perfis de `ug_ig_access` sem duplicar registros recuperados. Configurar os [onze serviços](FUNCIONAMENTO.md#onze-funções-do-servidor), retornos de login, `ug_ig_worker` e os dois acessos do GitHub no Vault, apenas no destino autorizado. Sem copiar valores para o Git.
8. Conferir diferenças de IDs, vínculos, datas, edições, exclusões, imagens, URLs absolutas e registros criados depois da cópia. Testar visitante, conta comum e proprietário. Conferir página pública e privada, sessões, edição e leitura de um link antigo em ambiente isolado. Reverter ao ambiente anterior se houver diferença sem explicação.
9. Em recuperação real, obter a decisão de troca, manter possibilidade de retorno, liberar primeiro leitura e depois gravação. Reativar apenas tarefas conferidas, uma a uma, após reconciliar filas, acessos e destinatários. **O ensaio termina antes desta etapa.**

## Ensaio integrado

Use Node 24, Python 3 com `zoneinfo`, PGlite 0.3.14 confiável previamente instalado fora do site e um ZIP v2 atual. A partir da raiz, em máquina privada sem rede, ajuste apenas os dois caminhos.

```sh
node tests/esquema.mjs /caminho/pglite/dist/index.js
node tests/recuperacao.mjs /caminho/pglite/dist/index.js
node mac/recuperar.mjs "/pasta/privada/copia.zip" /caminho/pglite/dist/index.js --integral
```

- O primeiro teste exercita a estrutura vazia e operações fictícias. O segundo simula um ZIP ausente e um incompleto e exige falha sem exposição de nomes privados. O último valida ZIP e planilhas, instala o esquema em memória, usa proprietário fictício e compara as colunas exportadas, datas, relações, cartões e imagens. Confere acesso de três perfis e bloqueio de tarefas. A pasta temporária é descartada ao terminar.
- Os serviços do provedor são simulados. O ensaio não autentica contas reais nem testa a rede, relógio, restauração completa de Auth, entrega, integrações ou reinstalação do serviço de arquivos. Ele restaura **o conteúdo do ZIP**. Uma categoria vazia prova somente o caso vazio.
- Em caso de erro, preserve a cópia, anote a etapa, confira versão e compare com outra cópia. O modo sem `--integral` conserva o teste simplificado para versões anteriores. Uma aprovação desse modo não substitui o ensaio integrado.
- A lista autorizada vem do [exportador](../supabase/functions/ug-backup/export.js). Repetir após mudança de esquema ou formato e antes de uma migração. Registrar data, versão, divergências e limites fora do repositório. Nunca enviar o ZIP para uma ferramenta pública.

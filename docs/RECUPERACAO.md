# Quando algo der errado

[Manual ilustrado](MANUAL.md) · [Como funciona](FUNCIONAMENTO.md) · [Reinstalação técnica](#instalação-em-banco-vazio) · [Teste do ZIP](#ensaio-integrado)

- [Mac perdido ou roubado](#se-o-mac-for-perdido-ou-roubado)
- [Jogo ou texto perdido](#perdi-um-jogo-ou-um-texto)
- [Conflito entre abas](MANUAL.md#conflito-entre-abas)
- [Aviso de backup](#se-o-backup-der-aviso)
- [Confirmação presa](#se-uma-confirmação-ficou-presa)
- [Envio ao Instagram a conferir](MANUAL.md#consultar-os-posts-do-instagram)
- [Reinstalar as tarefas do Mac](#reinstalar-as-tarefas-do-mac)

## Primeiros cinco minutos

1. Pare de repetir a ação que falhou, principalmente uma publicação ou envio. Confira se alguém já recebeu ou se a postagem já existe.
2. Anote a hora de Brasília, tela, aparelho e última coisa que funcionou. Se tirar uma foto da tela, cubra contatos e dados privados antes de compartilhar.
3. Preserve o aparelho onde estava editando. Não limpe o navegador, desinstale aplicativos ou apague arquivos.
4. Abra uma janela privada e compare o que está público. Se ainda entrar na sua conta, veja **Curadoria → Integrações**.
5. Guarde uma cópia do estado atual e mantenha separada a última cópia boa. Avise quem vai ajudar se havia texto sem salvar ou envio em andamento.

Se precisar de ajuda, procure quem mantém o site ou abra a conversa do projeto no Codex. Pode começar assim.

> No Universo Gryphon, em [tela], tentei [ação] às [hora de Brasília] usando [aparelho]. Vi [aviso]. A última vez que funcionou foi [data]. Há [texto pendente ou possível envio]. Confira primeiro em leitura, preserve a última cópia e me explique o que faria antes de alterar algo.

**Se alguém obteve acesso indevido**, use um aparelho confiável e a recuperação oficial da conta afetada. Revogue sessões e credenciais expostas. Confira alterações e destinatários. Não envie códigos de acesso, ZIP ou senhas em chamados públicos. Veja [segurança](../SECURITY.md).

## Perdi um jogo ou um texto

- **Jogo excluído.** Se ainda houver aviso, use **Desfazer**. Depois, abra **Curadoria → Acervo → Catalogar jogos → Lixeira de jogos**. Confira título, console e data. Toque em **Restaurar** e confirme. Se não o encontrar, anote o nome, console e horário antes de cadastrar outra cópia. A planilha de jogos mostra os ativos. O arquivo completo conserva inclusive registros marcados como excluídos.
- **Anotação de jogo perdida.** Preserve o que aparece em cada aparelho e os ZIPs datados anteriores à perda. Abra uma cópia de `Jogos.csv` e procure **Anotações** na linha do jogo e console certos. Compare com a ficha atual antes de recuperar só o trecho perdido. Se o jogo já estava excluído, a manutenção pode procurar o mesmo identificador em `games` de `universo.json` e conferir `data.notes`. Um texto que só estava no aparelho ainda não entrou no ZIP.
- **Texto de uma ficha.** Em `Todas-as-fichas.csv`, procure o título e confira a edição. Veja as colunas **Descrição** e **Anotações**. A planilha também inclui rascunhos.
- **Ensaio do Contraponto.** Em `Contraponto.csv`, procure o título e compare **Original** e **Ampliação**. Para consultar versões anteriores, peça ajuda para localizar o mesmo ID em `cp_history` dentro de `universo.json`.
- **Story do acervo.** Procure primeiro em **Central editorial → Todas** pelo título da obra. Se a pauta salva sumiu, peça ajuda para procurar em `universo.json`, em `data.ug_divulgacao`, a pauta com `content.storyOnly` verdadeiro. Consulte `content.items` e, se houver, `content.intro`. A cópia contém os textos e as fotos reduzidas que estavam salvos naquela data. Guarde os arquivos originais separadamente.
- **Fichas de um post do Instagram.** Confira o histórico e o perfil. Nunca repita um envio incerto. Preserve os dados do navegador e anote as marcas da aba se falhou a cópia local. Mesmo sem recibo ou após uma falha, reabra a mesma revisão da pauta na mesma conta e navegador e [confira as seleções guardadas](MANUAL.md#consultar-os-posts-do-instagram). Recupere as fichas desejadas antes de salvar uma edição que crie nova versão. Compare os nomes com a lista do arquivo. Se os relógios divergirem mais de dois minutos, confira o post sem presumir que a cópia corresponde à tentativa. Recuperar só muda a tela. O ZIP contém os vínculos já gravados em `ug_envios.archive`. As escolhas locais ficam fora dele.
- **Apóstrofo no início do texto.** As planilhas podem mostrar um apóstrofo extra antes de `-`, `=`, `+` ou `@`. Essa proteção evita que o programa trate o texto como fórmula. Se tiver dúvida ao copiar, confira o original em `universo.json`, que preserva o texto sem essa proteção.
- **Texto ainda no aparelho.** Volte à mesma conta, no mesmo navegador e aparelho. Confira a recuperação local, revisões e rascunhos. Compare antes de aceitar uma versão. A publicação pode ser mais antiga que a edição em andamento.
- **Para assistência:** localizar o identificador em cópia privada, comparar datas e versões com o registro atual e testar a correção isolada. Recuperar só o registro atingido, com autorização e uma cópia anterior. Não importar tudo para recuperar uma única nota.

## Se o Mac for perdido ou roubado

1. Em outro aparelho confiável, siga as [orientações da Apple para perda ou roubo](https://support.apple.com/pt-br/102481). Se o Buscar estava ativo, localize o Mac e marque-o como perdido. Proteja o e-mail e a Conta Apple. Registre a ocorrência se houve roubo.
2. Avise a manutenção imediatamente. **A chave de backup basta para baixar o ZIP inteiro.** Revogue as sessões e os acessos do aparelho perdido, inclusive os do GitHub e do Supabase. Revise também as sessões e os acessos à Brevo, ao Registro.br, ao Instagram e ao Substack. Confira acessos ao iCloud, alterações de conteúdo e publicações desde a perda. Evite incluir dados privados no pedido de ajuda.
3. Com assistência, substitua no servidor os dois resumos, `UG_BACKUP_DIGEST` e `CP_OBSIDIAN_DIGEST`, por resumos de **duas chaves novas e diferentes**. Siga as instruções de [vínculo do Mac](#reinstalar-as-tarefas-do-mac) abaixo. A chave do backup tem 32 bytes aleatórios, escritos como 64 caracteres hexadecimais. A do Obsidian tem 27 bytes aleatórios, escritos como 54 caracteres hexadecimais. Veja [como gerar a chave do Obsidian](#obsidian-e-contraponto). Faça a troca mesmo que ainda não tenha outro Mac. Guarde as novas chaves em local privado, fora do repositório e do aparelho perdido.
4. Peça à manutenção para conferir no projeto em uso se os dois resumos foram atualizados. Confira em leitura se os acessos antigos foram recusados e se os novos funcionam. Não envie chaves nem resumos no relatório. Preserve uma cópia anterior à perda em outro local privado. No novo Mac, valide o ZIP isoladamente e confira os rascunhos antes de religar a sincronização do Obsidian. Confira primeiro o destino do backup e depois os indicadores separados em Integrações. Considere ainda expostos os arquivos já baixados pelo aparelho perdido.

## Trocar de Mac

1. No Mac antigo, abra **iCloud Drive → Universo Gryphon → Backups**. Compare a data com o último trabalho salvo. Se puder, [baixe também uma cópia pelo site](MANUAL.md#cópia-pessoal).
2. No aparelho novo, confirme que o arquivo terminou de baixar e abre. Confira um item recente e guarde uma segunda cópia privada independente do iCloud. A sincronização pode propagar uma exclusão.
3. No Mac antigo, confira a fila **Pendentes**, as confirmações e os alertas. Preserve os ZIPs datados, o último válido e os que exigem revisão, inclusive os que ficaram apenas no aparelho. Faça uma cópia privada de segurança da pasta de suporte. Resolva a fila antes de pausar a tarefa antiga ou peça ajuda para conciliar as cópias manualmente. Não deixe duas máquinas confirmando em paralelo.
4. Reinstale com assistência. A referência e os incidentes da ug157 acompanham o servidor mesmo quando o novo Mac não tem histórico. Não transfira chaves, autorização de pasta ou estado da tarefa às cegas. Para uma troca de servidor, preserve separadamente o estado privado de conferência. Se ele faltar, compare o primeiro ZIP com a última cópia boa antes de estabelecer a referência. Preserve também a base do Obsidian.
5. Confira grupos, capas e alertas nos dois lados. Confirme que o novo Mac executou a tarefa, o servidor registrou a cópia e outro aparelho consegue abri-la. Só então decida o que fazer com o aparelho antigo.

O Mac verifica ao entrar na sessão e a cada hora cheia se falta a cópia das **22h de Brasília**. Se estiver desligado, a próxima execução usa os dados que encontrar ao voltar. Podem existir duas cópias na mesma data, por exemplo uma pela manhã e outra às 22h. Não escolha apenas pelo nome.

### Se o backup der aviso

**Referência inicial** significa que falta histórico para confiar na comparação. Não reconheça sozinho. Peça à manutenção que compare os 32 totais com os de uma cópia independente. Reconhecer essa referência não encerra avisos específicos de cada grupo.

**Depois de restaurar um servidor antigo.** A partir da ug159, se o último recibo confirmado no Mac for mais recente que o registro restaurado, o Mac informa quais grupos continuavam em alerta e a referência de cada um. A última cópia boa continua protegida. O menor total mostrado pode abranger apenas o período após a restauração. Compare com os ZIPs anteriores antes de reconhecer a mudança.

**Limite da comparação.** O alerta conta registros. Se uma anotação for apagada e o jogo continuar na Biblioteca, o total fica igual. Um ZIP datado anterior pode conservar o texto. Se o ZIP sumir antes de gerar um recibo local e o total voltar ao normal na noite seguinte, pode não haver registro da queda temporária. Preserve as cópias datadas em local independente. Uma queda de 100 para 70 e depois para 45 itens pode não disparar alerta. Cada noite é comparada com a referência anterior. Verifique ZIPs datados mais antigos se suspeitar de perda gradual. Ao encerrar o último alerta, a próxima cópia válida sem redução substitui a última boa no Mac.


1. Abra **Curadoria → Integrações → Backup do acervo**. Se o Mac ficou desligado, entre na sua sessão, confira o acesso à pasta do iCloud Drive e aguarde a próxima verificação. **Obsidian** é um indicador separado.
2. Se a última cópia confirmada foi gerada há 48 horas ou mais, confira a data da última cópia e se ela abre no Mac e em outro aparelho. Entregar hoje um ZIP antigo não reinicia o prazo. Antes da primeira confirmação, o prazo conta desde o início do acompanhamento. Um download pelo navegador não substitui a confirmação da tarefa.
3. Preserve os ZIPs de antes da queda e os posteriores em uma pasta privada independente. A cópia de ontem pode já estar incompleta. Em **Conferir todos os totais**, confira cada grupo e o número de jogos ativos. As oito planilhas são recortes. Para uma verificação técnica use `counts` dos 30 grupos em `universo.json`, o tamanho de `covers` e os jogos sem `deletedAt`. Se a tabela de jogos ou a de fichas ficar vazia, o servidor recusa a exportação. Investigue na hora, independentemente do alerta de 48 horas.
4. Quando um grupo positivo zera, ou um grupo de pelo menos dez perde metade ou mais, o painel guarda a referência, o menor total e o atual. **Reconhecer alteração** adota a contagem exibida para aquele grupo e aquela cópia. Uma confirmação desatualizada é recusada. Se o número voltou ao esperado, confira se os itens são os mesmos antes de encerrar o aviso. A próxima cópia que o servidor liberar poderá atualizar a última boa local. Um novo mínimo ou um novo episódio tem aviso próprio. Um e-mail depende da execução do monitor e da aceitação pela Brevo.
5. Para o diagnóstico técnico, compare `resultado.json`, `execucao.log` e `erros.log` na pasta de suporte da rotina. Confira `attempt`, `ok` e `error`. Após falha, os dados do último arquivo podem continuar ali para comparação. `ConfirmacaoPendente` indica que o arquivo chegou ao Mac e falta confirmar ao servidor. A lista `reduced` identifica os grupos em revisão. Se `hold` estiver ativo, preserve a cópia de revisão e a última boa. Se o estado local sumir ou estiver ilegível, a rotina tenta ler a última boa e confere a referência do servidor. Sem base confiável, confira todos os totais antes de reconhecer a referência inicial. Não apague a referência para silenciar o aviso.

### Reinstalar as tarefas do Mac

**Acervo**

1. Confirme a versão de Python com `zoneinfo` usada por [instalar.py](../mac/instalar.py), a pasta do iCloud e as permissões. Guarde a chave exclusivamente em `~/Library/Application Support/Universo Gryphon/backup.key`, legível apenas pelo usuário.
2. Se for preciso substituir a chave, gere localmente 32 bytes aleatórios em hexadecimal. Configure em `UG_BACKUP_DIGEST` nos segredos do Supabase apenas o resumo SHA-256 hexadecimal dos 64 caracteres da chave, sem quebra de linha. A substituição invalida a chave antiga. O [módulo público](../supabase/functions/ug-backup/device.js) lê essa variável. Uma nova implantação não exige editar o módulo.
3. Crie a pasta **iCloud Drive → Universo Gryphon → Backups** se ela faltar. Com as ferramentas de desenvolvimento do Mac instaladas, execute `python3 mac/auxiliar.py`. Abra **Backup do Grifo** em **Aplicativos** da sua pasta de usuário. Selecione somente **Backups** dentro de **Universo Gryphon** e clique em **Autorizar Backups**. A janela fecha sem mensagem. O [auxiliar](../mac/Backup.swift) recusa outras pastas. Não conceda acesso total ao disco. Repita a escolha se mudar de Mac ou se a autorização falhar.
4. Execute `python3 mac/instalar.py` **somente no Mac que assumirá a tarefa**. Ele substitui a instalação local e inicia o agente `br.gryphon.acervo`. Compare o código instalado com [acervo.py](../mac/acervo.py). O Mac relê o ZIP definitivo antes de confirmar a hora da exportação e o aviso de volume em `private.ug_backup_health`. A confirmação não comprova a sincronização na nuvem.
5. Se a ativação falhar nas três tentativas do instalador, considere a rotina parada. Não apague as cópias. Anote a mensagem e a hora e peça à manutenção para verificar a sessão do Mac, as permissões e o registro de `br.gryphon.acervo`. Após corrigir o problema, execute o instalador uma vez e confira a próxima entrega. Enquanto isso, abra **Minha conta → Backup do Universo Gryphon → Baixar acervo completo (.zip)** e guarde a cópia em local privado.
6. Confira a próxima cópia devida, o indicador no site e o arquivo em outro aparelho. Preserve a instalação anterior pausada até concluir a comparação.

Com o auxiliar, a rotina guarda o ZIP primeiro em `Pendentes` na pasta de suporte do Universo Gryphon. O auxiliar relê o arquivo na pasta autorizada e compara todos os bytes. Se a entrega falhar, não apague a fila. Abra **Backup do Grifo** para renovar o acesso e aguarde a próxima tentativa. Se `pendingOlder` estiver ativo, confira os arquivos anteriores que ainda não puderam ser entregues. A rotina tenta novamente sem baixar outra cópia da mesma noite.

O arquivo `Ultima-copia-validada.zip` fica no Mac fora do iCloud. Uma cópia com queda acentuada vai para `Copia-para-revisao.zip`, preservando a anterior. Os dois arquivos estão no mesmo equipamento. Mantenha também uma cópia independente em local privado.

### Se uma confirmação ficou presa

1. Guarde cópias privadas de `resultado.json`, dos ZIPs e de `Pendentes` antes de intervir. No Finder, use **Ir → Ir para a pasta** e abra `~/Library/Application Support/Universo Gryphon`. Não edite o resultado nem marque uma entrega manualmente.
2. Se o arquivo sumiu ou ficou ilegível, a ug158 permite confirmar a próxima noite válida, preservando a referência anterior. O ZIP ilegível permanece em `Pendentes` e a rotina o ignora ao confirmar os demais arquivos. Verifique também `Pendentes/Conferir` para arquivos de mesmo nome com conteúdo diferente. A identificação por conteúdo vale a partir da gravação da primeira impressão digital pela ug158. Para pendências antigas, a conferência usa data e contagens disponíveis.
3. Compare `file` com `deliveredFile` em `resultado.json`. O segundo pode indicar um nome alternativo quando o destino já continha outro ZIP. Um sufixo numérico, como em “Universo Gryphon 2026-12-27 2.zip”, é aceito. Um nome terminado em “cópia.zip” fica na pasta e é ignorado sem aviso. A pasta **Conferir** não tem limpeza automática. Não force a entrada de um arquivo renomeando-o.
4. Peça à manutenção para validar cada arquivo separado pelo [ensaio integrado](#ensaio-integrado). Se ele contiver dados que faltam, preserve-o à parte e avalie uma recuperação seletiva. Confira a hora dos dados e os alertas da nova entrega em Integrações antes de tratar o caso como resolvido.

**Atualização de instalações existentes**

1. Se partir da ug156, faça primeiro a alteração abaixo em ambiente de ensaio e confira a instalação. Ela acrescenta a coluna privada usada desde a ug157. Em uma instalação nova, siga a sequência do banco vazio. Na ug157 a coluna já existe.

```sql
alter table private.ug_backup_health
  add column if not exists review jsonb not null default '{}'::jsonb;
```

2. Para a migração da ug156, aplique também o bloco de `public.ug_signals()` em [02-funcoes.sql](../banco/02-funcoes.sql), do `CREATE OR REPLACE` até o `grant execute` exclusivo de `service_role`, incluindo a revogação. Confira que `select public.ug_signals()->'backup' ? 'review';` retorna verdadeiro com a conta de manutenção. Não execute o arquivo inteiro sobre a instalação em uso.
3. Implante primeiro `ug-backup` e `ug-monitor` com seus módulos locais. Para quem vem da ug156, atualize também `ug-instagram` com a interface da ug157 ou posterior, que compara a legenda anterior do Story. Veja [implantação](FUNCIONAMENTO.md#implantar-uma-função).
4. **Somente na implantação autorizada**, confira a chave e o destino fixo em `mac/acervo.py`. O instalador inicia a tarefa de imediato. Em ensaios use apenas os testes simulados, sem executar o auxiliar ou o instalador. No Mac já vinculado, preserve os arquivos e a fila. Execute `python3 mac/auxiliar.py` **antes** de `python3 mac/instalar.py`. Entre os dois passos, confira a permissão limitada à pasta Backups. O instalador tenta iniciar a tarefa até três vezes. Só prossiga depois de confirmar uma entrega completa, as contagens e a conferência do ZIP. A interface precisa da versão compatível do servidor. Não apague a fila para voltar de versão.

O auxiliar ignora temporários desconhecidos. Ele só remove sobras próprias identificadas, antigas e regulares. Não apague arquivos ocultos em lote.

### Obsidian e Contraponto

1. Pause a sincronização e preserve o cofre, a pasta privada do sincronizador e a configuração da tarefa `br.gryphon.contraponto`. Faça uma cópia independente antes de testar. Dois agentes atuando no mesmo cofre podem causar conflitos.
2. Em pasta privada fora do Git, confira [sincronizar.py](../mac/sincronizar.py), o arquivo `estado.json` com a última base sincronizada e a pasta de versões `backups`. Preserve a base anterior. Se ela faltar, mantenha a tarefa parada. Não crie um arquivo vazio nem use `{}` como atalho. Compare cada texto do cofre e a versão guardada no servidor numa cópia sem conexão. Recupere a base verificada antes de religar. O script sozinho não reinstala o iniciador local nem a configuração do agendador. Guarde essas peças em local privado.
3. Na mesma pasta, `pasta.txt` deve conter apenas o caminho completo do cofre escolhido, dentro dos documentos do Obsidian no iCloud. O argumento passado ao programa deve apontar para esse mesmo cofre. Confira as subpastas **02 - Em desenvolvimento**, **03 - Em revisão** e **04 - Publicados**.
4. Se precisar de uma chave nova, gere **27 bytes aleatórios** com um gerador seguro local, por exemplo `secrets.token_hex(27)` em Python. Guarde os **54 caracteres hexadecimais** no arquivo privado `device`, ao lado de `sincronizar.py`, sem espaços nem quebra de linha e com leitura só pelo usuário. Calcule o SHA-256 sobre o texto exato desses 54 caracteres. No servidor, configure apenas o resumo hexadecimal em `CP_OBSIDIAN_DIGEST`. A chave de 64 caracteres do backup não serve para o Obsidian. Confira o Python, o Ruby e a pasta de trabalho da tarefa. Não envie caminhos pessoais ou arquivos de estado ao GitHub.
5. Valide primeiro o vínculo e os conflitos em cópia controlada. A sincronização **pode alterar rascunhos**. Só religue a tarefa no destino autorizado, confira `resultado.json` da pasta do Contraponto e o indicador **Obsidian**. A publicação permanece na Curadoria.

**Recriar a tarefa de início da sessão do Obsidian**

1. Localize no [inventário privado](INVENTARIO-MODELO.md) a cópia de `Contraponto.app`. Restaure o aplicativo confiável e confira o comando, o cofre e a frequência que você registrou. Se só restar o script, pare e recupere o iniciador antes de prosseguir. Na sessão do usuário, confira `launchctl print "gui/$(id -u)/br.gryphon.contraponto"`. Se a tarefa já estiver registrada, verifique a configuração existente para evitar dois agentes.
2. Se faltar o arquivo, crie `~/Library/LaunchAgents/br.gryphon.contraponto.plist` conforme o modelo abaixo. Substitua o caminho de exemplo pelo caminho absoluto do aplicativo no Mac. Preserve o arquivo preenchido em local privado.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
  <key>Label</key><string>br.gryphon.contraponto</string>
  <key>LimitLoadToSessionType</key><string>Aqua</string>
  <key>RunAtLoad</key><true/>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/open</string>
    <string>-g</string>
    <string>/CAMINHO/ABSOLUTO/Contraponto.app</string>
  </array>
</dict>
</plist>
```

3. Confira a sintaxe com `plutil -lint "$HOME/Library/LaunchAgents/br.gryphon.contraponto.plist"`. Confira também o caminho e a base do cofre. A tarefa abre o aplicativo na sessão gráfica. A sincronização fica a cargo do aplicativo.
4. **A ativação abre o aplicativo imediatamente.** Só depois das verificações acima, no Mac autorizado e com a tarefa ausente, use `launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/br.gryphon.contraponto.plist"`. Confira o registro com `launchctl print` do passo 1, a data do resultado e o indicador em Integrações. Em ensaios isolados, deixe a tarefa desligada.

## Notícias ou preços

1. Compare uma notícia de duas fontes, depois a última data em **Integrações**. Em **Fontes de notícias**, procure **Falha na coleta**. Em **Canais de vídeo**, confira também **Ativo** ou **Pausado**. Verifique se houve publicação recente na origem.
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

### Restaurar o login por e-mail

Este roteiro descreve o que o [site espera](../app.js). Confira e registre a configuração efetiva no painel de autenticação do Supabase antes da migração. O ZIP não contém esses ajustes.

1. Confira o domínio principal em **Site URL**. Para o site atual, a referência é `https://www.universogryphon.com.br/`. Em **Redirect URLs**, permita somente as origens e caminhos autorizados. O pedido envia o endereço de origem e o caminho da página, sem a seção iniciada por `#`. Confira cada endereço que efetivamente oferece login. Não libere qualquer domínio.
2. Confira a autenticação por e-mail e as regras de cadastro. Em SMTP, registre no inventário privado o servidor, a porta, a opção de conexão segura, o remetente e onde obter a credencial. Confira o remetente autorizado no serviço de e-mail. O acesso ao SMTP é independente do acesso às listas da Brevo.
3. Confira os modelos de **Magic Link** e de confirmação de cadastro. O formulário do site aceita de seis a dez algarismos. O e-mail precisa mostrar o código de uso único, por exemplo `Seu código de acesso ao Universo Gryphon é {{ .Token }}.` Confira validade e prazo de reenvio no painel. Um modelo com apenas um link não orienta quem está na tela de código.
4. Em ambiente autorizado de teste, use uma caixa controlada pelo responsável. Confira acesso inicial e retorno de conta existente. Uma conta comum não pode abrir a Curadoria. Não registre códigos, endereços de sessão ou credenciais em capturas ou relatórios.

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
6. Não comprar créditos adicionais sem autorização expressa. A Carta é eventual. A decisão de iniciar com dez inscrições confirmadas não autoriza envio automático nem cria compromisso semanal.

## O que guardar separadamente

| Cópia | Cobertura e limites |
|---|---|
| ZIP privado do acervo | `universo.json` é a referência. Inclui jogos, fichas, rascunhos, revisões, edições, imagens de ensaios, objetos de covers, cadastro de grupos e parte do histórico editorial. Os oito CSVs se sobrepõem. Grifo-nosso.csv corresponde à seleção histórica, não a todos os cartões atuais. |
| Cópia privada do banco e arquivos | Verificar se o plano dispõe de restauração e manter cópia protegida independente conforme o acesso disponível. Verificar separadamente contas, consentimentos, mensagens, métricas e objetos do armazenamento. Não pressupor que uma cópia inclui a outra. |
| Código e diário | Preservar `main`, `edicoes` e `historico` do site e `main` do No Grifo fora do GitHub. Conservar também domínios, configurações e inventário de acessos em local privado. |
| Aparelhos e serviços | Arquivos ainda locais, fotos originais, Obsidian, conta do Instagram, Substack e mídias de terceiros não voltam pelo ZIP. Guardar separadamente o que for próprio. |

O ZIP não tem senha. Abra os CSVs em UTF-8, separador ponto e vírgula. Não publique ZIPs, dados pessoais ou o inventário preenchido. Use o [modelo vazio](INVENTARIO-MODELO.md) fora do repositório.

**Inventário privado.** Confira quem hospeda o DNS de cada domínio, além de quem o registrou. Anote o plano atual do Supabase, o que ele permite recuperar e a validade de cada autorização do GitHub. Para cada item registre onde conferir, a última verificação e se ficou algo pendente. Guarde a localização da cópia atual do inventário com o responsável pela recuperação.

Após recuperar o acesso ou trocar de aparelho, compare os prazos confirmados com os [avisos de manutenção no Lembretes da Apple](MANUAL.md#avisos-de-manutenção). Confira as subtarefas e os avisos antecipados antes de recriar o que faltar. Não coloque credenciais nos lembretes.

**O que não volta pelo ZIP**

- Contas, lista de leitores, comentários e contribuições de terceiros, destinatários, recibos de entrega e o campo `audience` da Carta. As respostas do próprio autor podem constar sem a mensagem do leitor.
- Medições de audiência, cliques dos atalhos, preços coletados e seu histórico.
- Arquivos temporários do espaço privado `ug-posts`, além de `result`, `media_id`, `container` e `files` de `ug_envios`. As capas de `covers` entram no ZIP.
- Comprovantes de e-mail do Story em `ug_story_email`. Depois de uma recuperação, confira a caixa editorial e o próprio Instagram antes de reenviar ou marcar como publicado.
- Prévias de `ug_preview_cards`. As geradas podem ser refeitas. Guarde à parte eventuais ajustes manuais.

Confira o histórico na plataforma antes de repetir qualquer ação. A lista de exclusões justificadas das tabelas fica no [teste de colunas](../tests/colunas.mjs).

**Cópia do código:** para cada repositório público, faça um clone novo com `git clone --mirror URL PASTA.git` em uma pasta privada vazia. Execute `git -C PASTA.git fsck --full` e `git -C PASTA.git bundle create ../COPIA.bundle --branches` com nomes diferentes. Teste em pasta vazia com `git clone -b main COPIA.bundle cesta` e confira `git -C cesta branch -a`. Guarde uma cópia independente. Um espelho sincronizado sozinho pode reproduzir uma exclusão.

### Falta uma data no diário

Confira o [índice de datas](https://github.com/Gryphon13/biblioteca-jogos/tree/historico) e o último fechamento. O dia atual só entra depois da meia-noite de Brasília. A execução agendada para 00h37 pode atrasar. A página anterior fornece o identificador da última versão registrada, para que uma alteração enviada ao GitHub após o fechamento ainda entre no período seguinte.

1. Abra [Histórico diário do Universo Gryphon](https://github.com/Gryphon13/biblioteca-jogos/actions/workflows/historico.yml) e confira a execução mais recente.
2. Se ainda estiver em andamento, aguarde. A rotina tenta consultar o GitHub mais uma vez em caso de falha temporária.
3. Se a execução falhou e ainda faltam datas, use **Run workflow** na ramificação **main**. Se o aviso indicar limite de consultas, aguarde a liberação antes de repetir.
4. Quando a execução terminar, abra o índice novamente e confira as datas.

A rotina recompõe até sete datas em falta por execução, inclusive entre dias existentes. Preserva os dias já fechados. Repita somente se ainda houver lacunas.

Sem nenhum registro, a execução começa pela véspera. Dias anteriores ao primeiro arquivo existente precisam de apuração manual pelo histórico do Git. Se o índice inteiro tiver sumido, recupere primeiro a ramificação historico da cópia independente.

## Testar, publicar e desfazer uma versão

1. Leia [Decisões](DECISOES.md). Registre a versão pública atual, o código do último commit bom e as dependências de banco e funções. Trabalhe numa cópia limpa da versão atualizada. Preserve arquivos locais de outras pessoas.
2. Ao mudar um arquivo do site em cache, atualize seu `?v=` em todos os lugares que o carregam, inclusive importações indiretas. Atualize também as referências dos arquivos que passaram a importar versões novas, até chegar ao HTML. Em [sw.js](../sw.js), confira as mesmas URLs e aumente o identificador do cache. Use o padrão `ug` seguido do número da versão. Não coloque dados privados entre os arquivos que o navegador guarda.
3. **Mudou o banco?** Atualize [banco/](../banco/), revise a lista de colunas incluídas e excluídas do backup e rode `tests/esquema.mjs`, `tests/colunas.mjs` e o [ensaio integrado](#ensaio-integrado) em ambiente separado. Para um banco existente, prepare a mudança incremental e o plano de retorno. Nunca reinstale o esquema vazio sobre dados reais.
4. Na raiz do repositório, com Node 24, Python 3.11 e PGlite 0.3.14, execute os comandos abaixo, um por vez. Ajuste o caminho do PGlite. As três últimas linhas usam Chrome no Mac, perfis temporários e uma simulação local. Deixe livre a porta 8907. Repita nas larguras relevantes para a alteração.

```sh
bash tests/verificar.sh /caminho/pglite/dist/index.js
node tests/navegacao.mjs local mobile
node tests/navegacao.mjs local mobile auditoria 390
node tests/navegacao.mjs local desktop auditoria 1366
```

O modo normal percorre a preparação do Contraponto, inclusive o primeiro comentário e a cópia para WhatsApp. Rode também os dois modos de auditoria. Para atualizar um banco da ug163, [ug164-cartoes.sql](../banco/ug164-cartoes.sql) troca só a consulta dos cartões públicos. Na instalação do zero, a proteção já está em `02-funcoes.sql`.

5. Confira `git status --short`, `git diff --check` e as alterações selecionadas com `git diff --cached`. Inclua só os arquivos revisados. Confirme a identidade pública do autor e o endereço privado de commits do GitHub. Não inclua ZIP, credenciais, textos privados ou dados de leitores. Com autorização para publicar, envie a revisão testada para `main`. A [Verificação isolada](../.github/workflows/verificacao.yml) roda a bateria de testes do script em propostas de alteração e envios a `main`. Ela não roda os navegadores nem lê o ZIP privado. Aguarde o resultado e confira separadamente a publicação do Pages.
6. Compare o site publicado com a versão esperada. Confira uma janela privada e uma aba que já estava aberta. Verifique página inicial, busca, links, conta e acesso privado, sem publicar conteúdo para testar. Se houver funções de servidor, siga [a implantação específica](FUNCIONAMENTO.md#implantar-uma-função).
7. **Para desfazer**, preserve a versão com problema e identifique exatamente as alterações que causaram a falha. Em cópia separada, use `git revert --no-commit CODIGO_DO_COMMIT` para preparar a reversão de um commit simples. Revise conflitos e mudanças posteriores. Atualize o identificador do cache para uma versão nova, teste e publique a correção autorizada em outro commit. Não reescreva o histórico. Reverter o site não reverte o banco, as funções, o que saiu por e-mail ou uma publicação externa. Se houver incompatibilidade, suspenda as gravações até validar o retorno separado.

### Atualizar da ug180 para a ug181

1. Em cópia isolada, interrompa um registro fictício antes de chegar ao serviço. Reabra a pauta, edite a legenda e confira o aviso junto ao botão de salvar. Cancele a confirmação, recupere as fichas e salve o rascunho. Verifique os identificadores e a ordem. Repita alterando só o lembrete. A revisão e a seleção devem permanecer.
2. Simule três recusas idênticas e confira se ficou uma cópia. Varie as fichas e confirme que as escolhas diferentes continuam disponíveis. Compare as fichas acrescentadas e retiradas entre abas. Confira o aviso após descartar uma cópia e simule armazenamento cheio. Uma seleção só da aba deve ficar identificada como temporária.
3. Antes de recarregar as abas, aguarde o fim das operações, preserve o texto e anote em local privado as seleções pendentes. Com autorização, publique só a interface e os guias. Banco, funções e backup do Mac permanecem iguais.
4. Para voltar à ug180, repita os cuidados e restaure a interface com uma nova versão do cache. Oriente o dono a recuperar as seleções antes de editar. A ug180 pode apagar as cópias da revisão anterior sem aviso.

### Atualizar da ug179 para a ug180

1. Com dados fictícios e serviços simulados, teste o registro manual e a fila sem recibo, após falha e com o relógio do aparelho três minutos adiantado e atrasado. Reabra a mesma revisão na mesma conta e navegador. Com os relógios distantes, confira a escolha local sem associação automática à tentativa. Verifique o isolamento entre contas, pautas e revisões. Recuperar deve mudar só as marcas da tela e manter o bloqueio de envios pendentes.
2. Com uma seleção guardada diferente, teste **Já publiquei no Instagram** e **Publicar agora**. Cancele a pergunta extra e confira se pode recuperar a cópia. Repita com **OK** e cancele a confirmação normal. Nenhum pedido deve sair nos dois casos. Com a mesma seleção, confira que só aparece a confirmação normal.
3. Use duas abas com seleções diferentes. Compare as marcas da aba recusada com a lista do arquivo. Simule uma gravação sem resposta e confira se a cópia permanece até a comprovação. Salvar uma seleção deve preservar a outra. Cancele e depois confirme **Descartar seleção guardada**. Confira que só a cópia escolhida saiu e que as marcas e o post permanecem iguais. Teste também a limpeza de uma revisão superada.
4. Preserve as edições abertas e anote em local privado as seleções ainda sem confirmação. Aguarde o fim das operações. Com autorização, atualize só a interface e recarregue as abas. Banco, funções, exportador e programa de backup do Mac permanecem iguais.
5. Para voltar à ug179, repita os cuidados e restaure só a interface com uma nova versão de cache. Recarregue as abas. A ug179 pode deixar de oferecer ou apagar uma seleção ainda útil. Compare as anotações com o histórico e confira o perfil. Nunca repita um envio incerto.

### Atualizar da ug178 para a ug179

1. Com dados fictícios e envios simulados, teste **Já publiquei no Instagram** e **Publicar agora**. Em cada caminho, confirme que 60 fichas permitem um único pedido de registro ou de fila e que 61 impedem o pedido. Simule uma sessão vencida sem renovação antes do registro. Confira se a Central mostra **Entre novamente** e se nenhum pedido de registro saiu.
2. Abra a mesma pauta em duas abas com seleções diferentes. Simule a perda da resposta do primeiro registro e a recusa do segundo. Confira as marcas e o aviso na segunda aba. Verifique que recuperar uma seleção só muda a tela e que só **Salvar no arquivo** grava a correção.
3. Simule a perda da resposta nos dois caminhos. Ao sair, confira a pergunta de descarte com armazenamento cheio e com marcas alteradas. A pergunta deve desaparecer para a seleção exata que o navegador consegue manter depois de recarregar a página. Compare duas opções do mesmo minuto pelos segundos e pelo total de fichas. Confira que a limpeza preserva as cópias em dúvida, mesmo antigas.
4. Preserve as edições abertas e anote em local privado as seleções ainda sem confirmação. Aguarde o fim das operações em curso. Com autorização, atualize apenas o site e recarregue as abas. Banco, função de envio, exportador e programa de backup do Mac permanecem iguais.
5. Para voltar à ug178, tome os mesmos cuidados e restaure só o site com uma nova versão de cache. Recarregue as abas e use uma por vez. Na ug178, uma sessão vencida pode parecer um pedido sem resposta. Confira o histórico e o perfil antes de agir. Não repita o envio.

### Atualizar da ug177 para a ug178

1. Com dados fictícios, simule a perda da resposta do registro manual e da fila. Confira a recuperação da seleção na mesma conta, pauta, revisão e navegador, inclusive com a lista vazia. Verifique que a Central não repete o pedido nem grava os vínculos recuperados por conta própria.
2. Na tela, confira a passagem de 59 para 60 fichas e o bloqueio da 61ª. Teste uma capa própria com falha na primeira foto e um ranking de imagem única com número acima do total de itens. Nesse ranking, a miniatura deve usar a última foto, como a prévia.
3. Preserve as edições abertas e anote em local privado as seleções ainda sem confirmação. Aguarde o fim das operações em curso. Com autorização, atualize somente o site e recarregue as abas da Central. O banco da ug177, a função de envio, o exportador e o programa do Mac continuam os mesmos.
4. Para voltar à ug177, tome os mesmos cuidados e restaure apenas a interface com uma nova versão de cache. A ug177 pode não recuperar uma seleção guardada antes da resposta do registro ou da fila. Confira o histórico e o perfil antes de corrigir as fichas. Não repita o envio.

### Atualizar da ug176 para a ug177

1. Em banco descartável, teste [a atualização](../banco/ug177-instagram.sql), [o retorno](../banco/ug177-retorno.sql) e a reaplicação. Compare com a instalação nova, inclusive permissões. Simule a edição do Grifo nosso antes e durante o envio e a confirmação de **A conferir**. Verifique uma capa própria e uma montagem com ensaio retirado. Confira no ZIP fictício os vínculos e os sinais privados `reviewWorks` e `noThumb`.
2. Preserve edições e seleções locais. Sem envios ou gravações em curso, com autorização, aplique a atualização em uma transação e publique a interface. O SQL troca somente `private.ug_grifo_review` e `public.ug_index_instagram`. Mantenha a função **ug-instagram** da ug176, o exportador e o programa do Mac. Recarregue as abas da Central. Compare em leitura os totais de posts, links, vínculos e miniaturas e confira as pendências.
3. Para voltar à ug176, suspenda as operações na Central, preserve as seleções que só estão no navegador e aguarde os envios em curso. Restaure a interface da ug176 e aplique o retorno da ug177. Recarregue as abas e repita as comparações. O retorno conserva os registros. Na ug176, evite **Salvar no arquivo** em cartões com dispensa de miniatura, pois a tela pode acrescentar a capa. Se um Grifo nosso mudou durante um envio ainda a conferir, preserve a tentativa até reinstalar a correção. Nunca responda **Não foi publicado** a um post que apareceu.
4. Para recuar também à ug175, conclua primeiro o retorno à ug176 e siga a seção abaixo. Não use publicação, e-mail ou limpeza geral de artes antigas como teste.

### Atualizar da ug175 para a ug176

1. Em banco descartável, teste [a atualização](../banco/ug176-instagram.sql), [o retorno](../banco/ug176-retorno.sql) e a reinstalação. Confira as duas respostas de **A conferir**, a recusa de tentativa antiga e a recuperação dos vínculos no ZIP. O campo `archive` já inclui as novas indicações. Não é preciso trocar o programa do Mac.
2. Salve as edições abertas. Sem envios em curso, aplique o SQL de atualização, implante **ug-instagram** e publique a interface, nessa ordem. Recarregue as abas da Central. Compare os totais de posts, links, vínculos e miniaturas. Nunca use um envio real para testar. Se restarem artes temporárias, preserve as referências até confirmar a remoção pelo serviço de armazenamento.
3. Para recuar, interrompa as operações na Central e identifique os posts com **conferir fichas** ou dispensa de miniatura antes de trocar a tela. Restaure o site e a função da ug175 e aplique o SQL de retorno da ug176. Confira os totais de novo. O retorno preserva os avisos e as respostas já registradas. **Na ug175, não use Atualizar miniatura em posts com “conferir fichas”.** A tela antiga apaga esse aviso ao gravar. Evite editar esses registros e os cartões com dispensa até voltar à versão compatível. Não repita publicações nem abra o ZIP pessoal em produção.

### Atualizar da ug174 para a ug175

1. Teste [a atualização](../banco/ug175-instagram.sql) e [o retorno](../banco/ug175-retorno.sql) em PostgreSQL isolado. Confira os testes de nova tentativa, miniatura privada, vínculos e restauração. A ug175 mantém a coluna e o formato do ZIP da ug174.
2. Antes da atualização, salve as alterações ou copie os textos pendentes das abas abertas da Central. Com a fila vazia e sem pedidos em curso, aplique a atualização, implante a função ug-instagram e publique o site. Recarregue as abas antigas da Central. Compare a lista pública, as miniaturas e os vínculos sem criar envios.
3. Para recuar, sem operações em andamento, execute o retorno e restaure função e site da ug174. Confira o arquivo de novo. Mantenha o validador e o exportador compatíveis com archive. Não repita envios nem restaure um ZIP em produção.

### Atualizar da ug173 para a ug174

1. Teste [a migração](../banco/ug174-instagram.sql) e [o retorno](../banco/ug174-retorno.sql) em banco isolado. Atualize o validador instalado com [acervo.py](../mac/acervo.py) antes de trocar o exportador. Ele também aceita ZIPs antigos sem o campo de arquivo. Se trocar o exportador primeiro, o programa antigo recusa o ZIP novo com “Colunas inesperadas em ug_envios” e a cópia daquela noite não é guardada. Mantenha o validador novo mesmo se precisar recuar.
2. Aplique a migração, implante a função ug-backup com o novo exportador e publique o site. O ZIP inclui a miniatura e os vínculos em ug_envios.archive. Não há ação de envio para o Instagram.
3. Confira como visitante o arquivo, a busca e as fichas. Para recuar, restaure a interface anterior e execute o retorno. Mantenha a coluna e o exportador compatíveis para preservar as associações.

### Atualizar da ug170 para a ug171

1. Teste [a migração](../banco/ug171-capa.sql) e [o retorno](../banco/ug171-retorno.sql) em banco separado. A migração mantém o estado ativo ou inativo de cada tarefa. As três agendas afetadas são monitor, Garimpo e resumo do Contraponto.
2. Com autorização, aplique a migração e implante `ug-monitor`, `ug-precos` e `ug-instagram` com o módulo compartilhado `avisos.js`. O monitor também importa `leituras.js` para os nomes das séries. Preserve as dependências e a autenticação. Confira os horários e publique o site. Para voltar, restaure site e funções anteriores e aplique o retorno. Ele preserva as datas privadas. Confira se já há avisos programados na Brevo.
3. O ZIP conserva as escolhas. Só as notícias trazem a data original de fixação. A tabela operacional `private.ug_cover_age` e recibos de aviso ficam fora dele. Ao reconstruir em ambiente isolado com as tarefas desligadas, depois de carregar os dados e religar os gatilhos, execute as três chamadas de `private.ug_cover_sync` da migração. Vídeos e Mira recomeçam a contagem. Antes de religar o monitor, confira se as notícias antigas já receberam aviso.

### Atualizar da ug169 para a ug170

1. Execute a suíte acima. Confira [migração](../banco/ug170-cartoes.sql), [retorno](../banco/ug170-retorno.sql) e reaplicação no banco isolado. O exportador não mudou de colunas. Se ele mudar, ajuste também a lista de campos em `mac/acervo.py` e o teste de contrato.
2. Com autorização, aplique primeiro a migração, depois implante `ug-monitor` e `ug-precos` com suas dependências. Confira as funções e os gatilhos antes de publicar o site. Mantenha a validação de imagens do `ug-instagram`. A geração preventiva usa a fila existente. Não execute uma postagem ou um envio para testar.
3. No Mac, compare `~/Library/Application Support/Universo Gryphon/acervo.py` com a versão anterior e substitua só esse arquivo pela versão testada, mantendo as permissões. Preserve fila, chaves e cópias anteriores. A validação recusa chaves de manifesto e colunas desconhecidas. Cada sequência de fotos pode somar cerca de 2,2 MB antes da compressão. Acompanhe o tamanho dos ZIPs datados no Finder e o espaço disponível no iCloud. Não apague pautas ou cópias para simular um teste.
4. Após salvar o que estiver em edição, recarregue as abas antigas. No iPhone, abra o [teste de imagem do Safari](../tests/story-safari.html) no site atualizado. Aguarde “Passou” e confira a sequência em **Revisar Story** sem enviar. Se for necessário comprovar entrega real, obtenha autorização específica antes do envio.
5. Para voltar, suspenda as edições, restaure as versões conferidas do site, das duas funções e do programa do Mac. Aplique o retorno SQL em transação. Ele mantém a privacidade dos cartões e a fila de atualização por mudança de visibilidade. Preserve também as cópias locais separadas de ensaios novos, que a ug169 não reconhece.

### Atualizar da ug168 para a ug169

1. Não há mudança de esquema. Em ambiente descartável, salve uma sequência com fotos fictícias. Confira a presença do conteúdo privado na cópia e a ausência de acesso para visitante e outra conta. Simule uma revisão vencida, o envio de um e-mail com as artes em ordem e o registro manual. Confirme que não há publicação pela Meta.
2. Com autorização, implante primeiro `ug-instagram` com [story-pack.js](../supabase/functions/ug-instagram/story-pack.js) e as demais dependências. Confira os arquivos, a autenticação e os testes antes de publicar a interface. Atualize abas antigas antes de abrir a Central.
3. Para desfazer, preserve os rascunhos e suspenda a edição das sequências. A interface da ug168 não reconhece esse formato. Mantenha no servidor o bloqueio de envio delas como Feed até uma versão compatível estar disponível. Não remova a marca `storyOnly` dos registros. Ao preparar o commit de retorno, preserve a pasta `supabase/functions/ug-instagram`, esta seção e a decisão UG-049. Confira o que será revertido antes de confirmar o commit.

### Atualizar da ug167 para a ug168

1. Confira o [ajuste dos cartões](../banco/ug168-cartoes.sql) e o [retorno conservador](../banco/ug168-retorno.sql) no PostgreSQL descartável. O teste de esquema cobre instalação, retorno e reaplicação. O exportador mantém as mesmas tabelas e colunas.
2. Com autorização, aplique o ajuste em uma transação. Confira que as personalizações de destinos retirados deixam a consulta pública mesmo quando existe um atalho válido com o mesmo código. Mantenha os vínculos legítimos. Confira a próxima geração do No Grifo separadamente.
3. Atualize `ug-monitor` e `ug-precos` com as dependências e a autenticação atuais. Confira as versões e os arquivos antes de publicar a interface. Acompanhe a próxima rodada agendada em Integrações. Não force um envio para testar.
4. No Mac, compare o programa instalado com a versão anterior e troque somente `acervo.py` pela cópia verificada. Preserve as permissões, a fila, as chaves e a última cópia boa. O validador recusa tabelas extras mesmo que os totais coincidam.
5. Para voltar, restaure o site e os programas anteriores a partir da versão conferida. O retorno SQL mantém ocultas as personalizações com rota gerada e atalho de mesmo código, inclusive as legítimas, até reaplicar o ajuste. Nenhum cartão é apagado.

### Atualizar da ug166 para a ug167

1. Teste no banco descartável a [migração do acervo e dos alertas](../banco/20261228121952_ug167_acervo_e_alertas.sql), o [retorno](../banco/ug167-retorno.sql) e a reaplicação. O teste de esquema verifica as definições, o sigilo dos cartões e o agendamento. Uma instalação nova já contém as mudanças.
2. Com autorização, aplique a migração em uma transação. Confira as permissões das duas operações de ficha e o horário e o estado da limpeza diária. Ela também remove os contadores vencidos de contato. Os campos de destino e volumes de `ug_preview_cards` servem para verificar se uma personalização ainda pode aparecer em público. Essa tabela continua fora do ZIP.
3. Atualize `ug-monitor` e `ug-precos`, preservando as autorizações. Publique o gerador do No Grifo e aguarde a geração. Confira o catálogo e só depois publique o site com as importações e a cópia offline na mesma versão. O formulário de personalização usa os destinos da geração nova.
4. Se precisar voltar, reverta primeiro o site por novo commit, depois o gerador e as funções. Aplique o retorno SQL em uma transação. Por privacidade, o retorno conserva as duas colunas e restringe a consulta a personalizações com link ativo e válido. As avulsas ficam guardadas, ocultas até a reaplicação. Antes de retornar ao editor antigo, salve as pendências abertas e evite edições concorrentes.

### Atualizar da ug164 e voltar se necessário

1. Confirme a ug164 e compare a função e os gatilhos em uso com a instalação registrada. Antes de atualizar, confira se há atalhos automáticos de pauta com título diferente do atual. Se houver, peça a Fábio para distinguir títulos manuais de versões antigas antes de divulgar. A atualização preserva os títulos divergentes. Em banco descartável, teste a [atualização da ug165](../banco/20261228001144_ug165_sincronizar_cartoes.sql), o [retorno](../banco/ug165-retorno.sql) e a atualização outra vez. O teste de esquema acima cobre esse caminho. A instalação nova já inclui a mudança.
2. Com autorização, aplique o arquivo de atualização numa única transação. Ele atualiza `private.ng_auto` e `private.ng_prepare` e liga `ng_status` e `ng_delete` à fila existente. Não há novas colunas para o exportador. Confira as definições sem editar pautas reais. Atualize `ug-instagram` antes de publicar o site. No No Grifo, aguarde a geração dos cartões e a publicação das páginas.
3. Se o banco precisar voltar à ug164, execute somente o arquivo de retorno numa transação. Ele restaura a função anterior e remove os dois gatilhos novos. Mantenha a proteção dos cartões da ug164. Até reaplicar a correção, confira a próxima geração de cartões após arquivar ou apagar. Para código e função, siga o passo 7 acima. Preserve a arte genérica de páginas retiradas.

## Instalação em banco vazio

**Sequência técnica oficial. Só em projeto novo, isolado e sem destinatários.** Os arquivos da raiz registram etapas históricas, exceto os dois complementos explicitamente listados abaixo. Não execute todos os SQLs em bloco. Nunca use o primeiro usuário cadastrado como critério de propriedade.

**Não existe um carregador do ZIP para o banco real.** Os programas de ensaio usam um banco descartável em memória. Uma recuperação de produção exige uma migração assistida, testada em separado e autorizada pelo proprietário.

1. Usar PostgreSQL 17, papel administrativo, serviços Auth e Storage, papéis `anon`, `authenticated` e `service_role`. Isolar API, automações, rotas públicas e saída para provedores. Confirmar Vault, pg_net, pg_cron e extensão http no esquema `ug_dispatch`, criando o esquema antes da extensão.
2. Instalar [01-estrutura.sql](../banco/01-estrutura.sql). Rever privilégios padrão do provedor. O arquivo não traz dados de produção.
3. Em instalação real futura, parametrizar `projeto.invalid` em cópia privada de [02-funcoes.sql](../banco/02-funcoes.sql). Em teste, preservar o destino inerte. Conferir URLs e a preferência opcional `ug.obra_preferida`. Aplicar as funções e [03-regras.sql](../banco/03-regras.sql).
4. Aplicar [04-agenda.sql](../banco/04-agenda.sql) e confirmar **15 tarefas inativas**. Aplicar [05-inicial.sql](../banco/05-inicial.sql) para criar os espaços de arquivos e os registros iniciais de `private.cp_health`, `private.ug_letter_health`, `private.ug_letter_sender`, `public.ug_link_service`, `public.ug_price_runs` e os dois perfis pendentes em `public.ug_ig_access`. O acompanhamento do backup nasce em 01. Instalar [grifo-nosso.sql](../grifo-nosso.sql) e [previas-encadeadas.sql](../previas-encadeadas.sql), nessa ordem.
5. Confirmar por canal independente a conta verificada do proprietário no destino, conferir o identificador e cadastrar somente esse vínculo em `library_owner`. Validar com uma segunda conta sem privilégios. Confirmar no Storage que `ug-posts` é privado, aceita apenas JPEG até 2 MiB e começa vazio. `covers` é público e aceita JPEG, PNG ou WebP até 5 MiB. Conferir as políticas. Restaurar as capas com os nomes do manifesto e conferir tamanhos e resumos SHA-256. As políticas exigem que a pasta comece pelo identificador do dono. Se ele mudar, planejar a troca dos caminhos e das URLs, preservar os links anteriores e testar leitura, edição e remoção de uma cópia fictícia em ambiente isolado.
6. Antes de carregar os dados, preservar o estado original. Testar a ordem e os vínculos de [integral.mjs](../mac/integral.mjs) no ensaio descartável. Em migração assistida, tratar gatilhos que recriam mesas, filas e datas, respeitando chaves estrangeiras. Associar jogos e contribuições ao dono correto. Não criar autores fictícios para respostas sem comentário original. Não reativar ordens de publicação. Conferir restrições e revalidar permissões depois da carga.
7. Manter os registros iniciais sem autenticação declarada e sem indicar sucesso prévio. Conferir `ug_mira` e os perfis de `ug_ig_access` sem duplicar registros recuperados. Configurar os [onze serviços](FUNCIONAMENTO.md#onze-funções-do-servidor), o [login por e-mail](#restaurar-o-login-por-e-mail), `ug_ig_worker` e os dois acessos do GitHub no Vault apenas no destino autorizado. Não copiar valores secretos para o Git.
8. Conferir diferenças de IDs, vínculos, datas, edições, exclusões, imagens, URLs absolutas e registros criados depois da cópia. Testar visitante, conta comum e proprietário. Conferir página pública e privada, sessões, edição e leitura de um link antigo em ambiente isolado. Reverter ao ambiente anterior se houver diferença sem explicação.
9. Em recuperação real, obter a decisão de troca, manter possibilidade de retorno, liberar primeiro leitura e depois gravação. Reativar apenas tarefas conferidas, uma a uma, após reconciliar filas, acessos e destinatários. **O ensaio termina antes desta etapa.**

## Ensaio integrado

Um atalho ativo pode apontar para um ensaio retirado ou uma ficha oculta. A restauração preserva o registro. Na comparação dos destinos públicos, só entram os que passam por `private.ng_valid(target)`. Não republique uma obra para fazer o teste passar.

Se houver envios marcados como `queued`, `running` ou `sending`, a verificação integrada interrompe a recuperação. Mantenha a cópia isolada e o original intacto. Confira no destino o que já saiu, separe o que ficou incerto e peça assistência para reconciliar os registros. Não libere a fila para testar. Os testes automáticos usam dados fictícios e não comprovam por si sós a recuperação de uma cópia real com todos os grupos preenchidos.

Use Node 24, Python 3 com `zoneinfo`, PGlite 0.3.14 confiável previamente instalado fora do site e um ZIP v2 atual. A partir da raiz, em máquina privada sem rede, ajuste apenas os dois caminhos.

```sh
node tests/esquema.mjs /caminho/pglite/dist/index.js
node tests/colunas.mjs /caminho/pglite/dist/index.js
node tests/recuperacao.mjs /caminho/pglite/dist/index.js
node mac/recuperar.mjs "/pasta/privada/copia.zip" /caminho/pglite/dist/index.js --integral
```

- `esquema.mjs` exercita a instalação vazia. `colunas.mjs` compara o catálogo da instalação descartável com o exportador e a lista de exclusões justificadas. Verifica inclusive um atalho desativado. Esse teste não detecta mudanças que só existem no servidor. Confira separadamente se o banco real está representado em [banco/](../banco/).
- `recuperacao.mjs` simula ZIP ausente e incompleto e exige falha sem divulgar dados privados. O último comando valida ZIP e planilhas, instala o esquema em memória, usa proprietário fictício e compara as colunas exportadas, datas, relações, cartões e imagens. Confere acessos de visitante, conta comum e dono, incluindo permissões por coluna, rascunhos, histórico, serviços privados e bloqueio das tarefas. A pasta temporária é descartada ao terminar.
- Os serviços do provedor são simulados. O ensaio não autentica contas reais nem testa a rede, relógio, restauração completa de Auth, entrega, integrações ou reinstalação do serviço de arquivos. Ele restaura **o conteúdo do ZIP**. Uma categoria vazia prova somente o caso vazio.
- Em caso de erro, preserve a cópia, anote a etapa, confira versão e compare com outra cópia. O modo sem `--integral` conserva o teste simplificado para versões anteriores. Uma aprovação desse modo não substitui o ensaio integrado.
- A lista autorizada vem do [exportador](../supabase/functions/ug-backup/export.js). Repetir após mudança de esquema ou formato e antes de uma migração. Registrar data, versão, divergências e limites fora do repositório. Nunca enviar o ZIP para uma ferramenta pública.

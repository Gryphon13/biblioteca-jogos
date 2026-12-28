# Como o Universo Gryphon funciona

[Guia passo a passo](MANUAL.md) · [Decisões](DECISOES.md) · [Para quem mantém o site](#para-quem-mantém-o-site) · [Recuperação](RECUPERACAO.md)

## Imagine que você quer indicar um disco

1. **Você procura o disco** na lupa. A ficha reúne informações do álbum, edições, nota e comentário. Sua coleção e suas indicações podem se sobrepor. É possível indicar algo que você ainda não tem.
2. **Você decide como falar dele.** Uma frase cabe na Mira. Uma história sobre a gravação rende uma pauta de Na vitrola. Uma descoberta que liga o disco a um jogo pode ganhar um Grifo nosso.
3. **Você salva o trabalho.** Um rascunho salvo na sua conta pode ser retomado em outro aparelho. Se a conexão caiu e só existe uma cópia local, volte ao aparelho onde escreveu. Não limpe o navegador.
4. **Você decide se o leitor já pode ver.** No Grifo nosso, publicar cria uma versão pública. É possível preparar a próxima revisão sem alterar a que está no ar.
5. **Você escolhe onde divulgar.** A Central aproveita as imagens e o texto para montar o carrossel. Você pode adaptar a legenda sem reescrever o original. Publicar no site, publicar no Instagram e enviar uma Carta são decisões separadas.

Se você **mudar só o lembrete**, a pauta mantém a aprovação. Se editar o texto ou a arte, volte a conferir o material. O relógio da Central usa a hora de Brasília e nunca dispara uma publicação.

A **Carta do Grifo** chega de vez em quando. Fábio pretende começar quando houver pelo menos dez inscrições confirmadas. Atingir essa quantidade não inicia o envio. Ele escolhe quando há material e confirma cada edição. Se a cota gratuita acabar, aguarde a renovação. Qualquer compra de créditos exige autorização prévia de Fábio.

![Grifo nosso na Curadoria. O aviso explica que salvar mantém as alterações privadas](imagens/grifo.png)

## O que cada pessoa consegue fazer

| Quem está usando | O que encontra |
|---|---|
| Leitor sem entrar | Páginas públicas, coleções, indicações, notícias, vídeos e arquivos. Pode guardar escolhas no próprio navegador. |
| Leitor com conta confirmada | Também participa conforme as opções da página. As contribuições passam por moderação. |
| Proprietário | Cria, revisa e publica, organiza o acervo, acompanha acessos e baixa a cópia privada. |

**Para conferir o que está público**, abra o endereço numa janela privada sem entrar na conta. Um rascunho não deve aparecer. Se estiver visível, pare a divulgação e procure assistência. Uma foto enviada como capa pública pode ser acessada por quem conhece o endereço dela.

## Três lugares com a palavra arquivo

| Onde você está | O que significa |
|---|---|
| Mais → Grifo nosso ou Grifo Extra | Leitura pública das edições publicadas, inclusive as que já saíram da capa. |
| Central editorial → Arquivados | Área de trabalho privada para pautas guardadas manualmente. Consulte **Publicados** para ver publicações. |
| iCloud Drive → Universo Gryphon → Backups | Cópias privadas para recuperar dados. O ZIP pode conter anotações e rascunhos. |

## Onde ficam as coisas

| Serviço | Em palavras simples | O que conferir se der problema |
|---|---|---|
| GitHub | Guarda os arquivos que fazem o site funcionar, as instruções e versões anteriores. O serviço Pages entrega as páginas aos leitores. | Se todo o site está antigo, confira a última publicação. |
| Supabase | Confere sua conta, guarda o que você salva e controla quem pode ver cada registro. Também armazena fotos enviadas. | Se faltam alterações, verifique sua conexão e a conta antes de editar de novo. |
| No Grifo | Dá um endereço curto a uma página. Algumas páginas também ganham uma apresentação própria para mensagens. | Abra o link e compare com a edição publicada. |
| Registro.br | Administra os nomes dos sites. As configurações de endereço também influenciam o e-mail da Carta. | Confira renovação e endereços antes de trocar qualquer registro. |
| Brevo | Entrega mensagens, guarda os contatos da Carta e informa quais envios aceitou. | Aceite significa que o serviço recebeu o pedido. A entrega ainda pode falhar. |
| Instagram e Substack | Têm suas próprias publicações e acessos. | Confira diretamente o perfil e a publicação antes de repetir uma ação. |
| Mac e iCloud | O Mac pede uma cópia do acervo e verifica o ZIP salvo. O iCloud cuida da sincronização entre aparelhos. | Confira **Integrações → Backup do acervo** e abra o arquivo em outro aparelho. O indicador **Obsidian** acompanha apenas os textos. |

### Como saber se a cópia deu certo?

1. Em **Curadoria → Integrações**, procure **Backup do acervo**. O horário é o dos dados exportados para a última cópia que o Mac confirmou. Baixar o ZIP pelo site não atualiza esse indicador.
2. O sistema compara cada grupo com sua própria referência. Sem alerta ela acompanha a cópia seguinte. Uma sequência de perdas graduais pode passar despercebida. Também pode faltar o aviso de uma queda que só aparecia num ZIP perdido antes de a rotina registrar o recibo. Se o servidor voltar a uma cópia mais antiga, a rotina usa a data da última confirmação do Mac para recuperar alertas pendentes. Acertar o relógio do Mac não descarta as quedas já registradas. Se o grupo chegar a zero ou cair pela metade a partir de dez registros, o aviso fica aberto até você conferir. Uma nova queda em outro grupo ou um novo mínimo gera outro alerta. Guarde a última cópia boa e a que gerou o aviso. Se todos os registros de jogos ou de fichas sumirem do banco, a exportação é recusada. O aviso de atraso é separado e conta 48 horas desde a hora dos dados da última cópia confirmada ou desde o início da medição.
3. Abra **iCloud Drive → Universo Gryphon → Backups** em outro aparelho. Mesmo com o indicador em dia, o envio à nuvem ainda pode estar pendente. Guarde outra cópia fora do iCloud. Veja [como investigar um aviso](RECUPERACAO.md#se-o-backup-der-aviso).

## Por que uma notícia pode estar atrasada?

As notícias chegam em rodadas. O site procura a edição mais recente e pode usar uma anterior se a consulta falhar. Se uma única fonte parar, as demais ainda podem aparecer normalmente.

1. Abra **Curadoria → Integrações**. Compare os últimos horários e observe qual serviço está com aviso.
2. Se o problema for de um veículo, abra **Fontes de notícias** e procure **Falha na coleta**. Em **Canais de vídeo**, confira também se o canal está **Ativo** ou **Pausado**.
3. Se todas as fontes estiverem antigas, anote quando foi a última atualização e siga [Notícias ou preços](RECUPERACAO.md#notícias-ou-preços).
4. Se abriu o conteúdo e ele está correto, mas a imagem na conversa ainda é antiga, confira a prévia abaixo.

### Por que uma carta do No Dawn pode sumir?

As seis cartas vêm do [site do jogo](https://nodawntcg.com/pt-br). Quando a equipe muda o endereço de uma delas, o Universo Gryphon tenta a imagem correspondente no [kit para criadores](https://nodawntcg.com/creators). Ela pode ser menor. Se as duas falharem, escolha a linhagem e use o link para abrir o kit.

Para a manutenção, confira o catálogo `nodawn-cartas.js`, usado por `nodawn.js` na leitura e por `pauta.js` na sugestão da Central. As alternativas ficam em `nodawn.js`. Abra as seis miniaturas e amplie cada carta. Um endereço antigo pode responder com sucesso e devolver uma página de texto em vez da foto.

## Por que o WhatsApp às vezes mostra o símbolo do site?

Ao colar um link, o WhatsApp tenta ler o título e a imagem disponíveis naquele endereço. O texto depois do símbolo **#** ajuda o navegador a abrir a tela certa, mas pode não chegar ao programa que monta o cartão.

1. Se o original já estiver publicado, teste a leitura numa janela sem login. Se estiver em rascunho, aguarde a decisão de publicar.
2. Se aparecer **Prévia com a capa em preparação**, aguarde a geração da página individual. Se não foi possível consultar o link, confira a conexão e toque em **Tentar novamente** na aba WhatsApp da Central.
3. Cole em uma conversa, sem enviar. Veja se o título e a foto são os da matéria. Se for só o símbolo do site, aguarde e consulte a Central de links.
4. Um aplicativo pode guardar uma prévia antiga. A correção da página não garante que mensagens antigas mudem.

---

### Quando duas pessoas ou aparelhos editam a mesma pauta

A Central compara a versão aberta com a salva ao gravar, inclusive na primeira gravação de uma sugestão. Se os dados forem iguais, a gravação pode ser reconhecida sem criar outra versão. A legenda do Story é independente do Feed. Se houver conflito, mantenha a tela aberta e use **Comparar versões**. Antes de reabrir, preserve cada texto em uma nota privada. Uma falha ao consultar a legenda do Story impede usá-la como se nunca tivesse sido salva.

## Para quem mantém o site

A leitura cotidiana termina aqui. Abaixo ficam o mapa técnico, os responsáveis por cada serviço e os pontos que precisam de conferência ao trocar de projeto. A [única sequência de reinstalação](RECUPERACAO.md#instalação-em-banco-vazio) fica no plano de recuperação.

### Código e conteúdo

- A interface vem de `main`. [Entrada](../index.html), [configuração pública](../boot.js), [biblioteca](../app.js), [coleções](../universo.js), [navegação privada](../curadoria.js), [cache](../sw.js). Ao trocar o projeto, revisar também a política de origens do HTML, destinos de retorno de acesso e chaves publicáveis.
- O [portal](../portal.js) lê as coletas de [edicoes](https://github.com/Gryphon13/biblioteca-jogos/tree/edicoes/data) e tem dados de reserva. [Rotina](../.github/workflows/portal.yml), [planejamento](../scripts/saude.py), [fontes](../scripts/editorias.py), [regras de assunto](../editorial.js). Preços físicos usam `ug_prices`, `ug_market_links` e `ug_watch`. A vitrine [filtra](../mercado.js) registros antigos.
- `games` mantém as versões e anotações privadas. As estrelas da avaliação são públicas. `game_cards` é a tabela de exposição reduzida. `works` reúne acervo e indicações. [Pilhas](../leituras.js) e versões agrupadas são apresentações. Um total por título pode diferir do total de linhas.
- [Central](../divulgacao.js), [índice](../central.js), [sugestões](../pauta.js) e [artes](../arte.js) distinguem pauta, mensagem, revisão e envio. `ug_divulgacao` não substitui `ug_envios`. [Grifo nosso](../grifo.js) separa mesa, histórico e publicação. `picks` preserva a seleção inaugural. [Extra](../extra.js) e [Contraponto](../contraponto.js) têm fluxos próprios.
- A [Carta](../carta.js) usa edições e histórico privados, contatos na Brevo e referências protegidas no banco. A tela e a função de servidor precisam manter o mesmo [modelo](../carta-layout.js).
- [Segurança](../SECURITY.md) inclui perfis, exposição de fotos e resposta a incidentes. As definições SQL em [banco](../banco/) não contêm os registros reais de configuração.

### Onze funções do servidor

Cada nome leva à pasta de implantação. Inclua os arquivos importados por cada função. Consulte o painel e a versão implantada antes de substituir qualquer segredo. Os nomes abaixo são referências, nunca valores de acesso.

| Função | Finalidade e dependências específicas |
|---|---|
| [contraponto-import](../supabase/functions/contraponto-import) | Importa o perfil profissional. Verificar `CONTRAPONTO_INSTAGRAM_TOKEN`, autorização da rotina e deduplicação por origem. |
| [cp-boletim](../supabase/functions/cp-boletim) | Avisos editoriais. Conferir `UG_SENDER`, Brevo e autorização do pedido. |
| [cp-obsidian](../supabase/functions/cp-obsidian) | Sincronização privada do Mac. Conferir `CP_OBSIDIAN_DIGEST`, versões e conflitos. |
| [ug-backup](../supabase/functions/ug-backup) | Exportação e confirmação da cópia validada. Exige banco, Storage e validação do proprietário ou do dispositivo. Sem `UG_BACKUP_DIGEST`, o acesso do Mac é recusado. |
| [ug-carta](../supabase/functions/ug-carta) | Inscrição, confirmação, cancelamento, prévia e lotes. Conferir `contacts.js`, `layout.js`, remetente, lista, autorização e cota. |
| [ug-channel](../supabase/functions/ug-channel) | Gestão de canais. Verificar `UG_OWNER_ID` e sessão. |
| [ug-contato](../supabase/functions/ug-contato) | Formulário. Verificar `UG_CONTACT_API_KEY`, `UG_SENDER`, `UG_CONTACT_TO` e Brevo. |
| [ug-instagram](../supabase/functions/ug-instagram) | Artes, acesso dos perfis e publicação. Revisar identificador fixo do dono, `UG_INSTAGRAM_ID`, `UG_INSTAGRAM_TOKEN`, `UG_META_APP_SECRET`, leitura profissional e Brevo. |
| [ug-link-preview](../supabase/functions/ug-link-preview) | Título e imagem de endereços públicos. Validar `UG_OWNER_ID`, sessão, limites e redirecionamentos. |
| [ug-monitor](../supabase/functions/ug-monitor) | Estado dos serviços, avisos e resumo de tarefas. Conferir `UG_OWNER_ID`, autorização das rotinas e sinal de `private.ug_backup_health`, separado do Obsidian. |
| [ug-precos](../supabase/functions/ug-precos) | Preços físicos e notificações. Conferir lojas, autorização, identificador fixo do destinatário e Brevo. |

O [arquivo de implantação](../supabase/config.toml) especifica o arquivo inicial das onze funções e `verify_jwt = false` em cada uma. Isso dispensa a verificação automática do token na entrada do serviço. Cada função precisa conferir por conta própria a autorização de cada ação. Verificar especialmente operações de administrador, de dispositivos e de tarefas agendadas. Nunca copiar credenciais para o navegador ou o repositório.

### Implantar uma função

1. Confirme o projeto, a função e a versão em uso. Guarde uma cópia privada da versão anterior. Um envio do site ao GitHub não instala as funções no Supabase.
2. Em projeto isolado, mantenha tarefas e envios suspensos. Configure no painel de segredos apenas os valores autorizados para esse ambiente. Verifique as variáveis lidas pela função e pelos módulos importados, inclusive `CP_BREVO_KEY` quando aplicável. As chaves de dispositivos ficam no Mac. No servidor entram os resumos.
3. Na raiz do projeto, com a ferramenta de linha de comando do Supabase autenticada, substitua `REFERENCIA_DO_PROJETO` pelo identificador conferido. Para implantar somente o monitor, use `supabase functions deploy ug-monitor --project-ref REFERENCIA_DO_PROJETO`. Para outra função, troque o nome pelo da tabela. Confira os arquivos importados e o modo de autenticação no destino.
4. Teste com dados fictícios e saídas externas bloqueadas. Verifique que uma conta comum não acessa ações privadas. Em produção autorizada, confira a versão e o estado em **Integrações** sem disparar publicações. Na troca do backup, instale primeiro a estrutura e as funções do banco, depois `ug-backup` e `ug-monitor`, e por último o programa do Mac.
5. Se necessário, reimplante a versão anterior compatível com a estrutura do banco. Mantenha acesso e envios suspensos enquanto restar dúvida sobre permissões ou pedidos já processados. Registre a mudança no Git sem valores secretos.

### Identificadores fixos e mudança de projeto

Registre os valores conferidos no [inventário privado](INVENTARIO-MODELO.md). Eles identificam contas e serviços e devem corresponder aos do destino.

| Vínculo | Onde conferir |
|---|---|
| Proprietário | `library_owner.owner_id`, `UG_OWNER_ID`, `ownerId` em [ug-instagram](../supabase/functions/ug-instagram/index.js) e o identificador na consulta a `/auth/v1/admin/users/` de [ug-precos](../supabase/functions/ug-precos/index.js). Trocar o e-mail não muda automaticamente esses vínculos. |
| Aplicativo Meta | Constante `app` em [access.js](../supabase/functions/ug-instagram/access.js). Conferir o aplicativo dono da credencial antes de renovar. |
| Perfil profissional de leitura | `userId` e `handle` em [contraponto-import](../supabase/functions/contraponto-import/index.js), o identificador de leitura em `ug-instagram/index.js` e o perfil `fabiosouza.psi` no banco. |
| Perfil de publicação | `UG_INSTAGRAM_ID` e o perfil `universo.gryphon` em `ug_ig_access`. Conferir separadamente leitura e publicação. |

Antes de migrar, faça uma busca nos **dois repositórios** atualizados. Troque os caminhos e os termos em maiúsculas pelas referências públicas antigas. Nunca pesquise chaves ou senhas pela linha de comando. O resultado mostra apenas nomes de arquivos.

```sh
git -C /caminho/biblioteca-jogos grep -ilE 'Gryphon13/(biblioteca-jogos|nogrifo)|PROJETO_ANTIGO|ID_DONO|ID_APP_META|ID_PERFIL|supabase[.]co|universogryphon[.]com[.]br|nogrifo[.]com[.]br|gryphon13[.]github[.]io|fabiosouza[.]psi|universo[.]gryphon' HEAD
git -C /caminho/nogrifo grep -ilE 'Gryphon13/(biblioteca-jogos|nogrifo)|PROJETO_ANTIGO|ID_DONO|ID_APP_META|ID_PERFIL|supabase[.]co|universogryphon[.]com[.]br|nogrifo[.]com[.]br|gryphon13[.]github[.]io|fabiosouza[.]psi|universo[.]gryphon' HEAD
```

Revise o código de origem, os endereços de retorno do login, o domínio de cada cópia instalada no Mac e as permissões dos serviços. Gere novamente as páginas derivadas. Repita a busca no destino e explique eventuais referências antigas mantidas por compatibilidade.

### No Grifo e prévias

1. O [gerador](../publicacao/previas.mjs) usa conteúdo público. A [rotina principal](../.github/workflows/previas.yml) sincroniza `obra/`, `ensaio/` e `extra/`, mais `previas.json` e `sitemap.xml`. `extra/grifo-…` corresponde ao Grifo nosso. Despublicar retira a página na próxima geração. O histórico e o cache das redes podem conservar cópias. Não editar saídas geradas.
2. Depois do aceite do pedido, a [fila encadeada](../previas-encadeadas.sql) espera ao menos 90 segundos antes de pedir cartões ao [No Grifo](https://github.com/Gryphon13/nogrifo). Aceite do pedido não prova que a página já existe.
3. O segundo repositório usa `cartoes.py`, `direto.js` e páginas próprias para cartões estáticos. `404.html` e `go.js` resolvem atalhos dinâmicos. Manter [ir/go.js](../ir/go.js) em sintonia com o domínio curto. Verificar destino, origem e imagem antes de preferir um atalho.
4. Arquivar ou excluir uma pauta com atalho automático pede a atualização na mesma fila. O prazo de uma prévia pendente é preservado. Na geração, o No Grifo troca a página retirada e a imagem antiga por versões genéricas. Uma nova aprovação volta a gerar a arte. Aplicativos e o histórico do Git podem conservar cópias anteriores.
5. Na mudança de projeto, siga a [busca nos dois repositórios](#identificadores-fixos-e-mudança-de-projeto) para incluir páginas de retorno, arquivo da Carta, geradores e redirecionamentos.

### Quando as tarefas rodam

Horários previstos em Brasília. Há atrasos possíveis. Conferir [agenda SQL](../banco/04-agenda.sql) e os arquivos de automação antes de atribuir uma falha.

- Portal nos minutos 12 e 42. A rodada de 12 inclui agenda e ofertas rápidas. Catálogos completos têm intervalo próprio. Preços físicos no minuto 17 e monitor no 36.
- Filas de prévias, cartões e Instagram a cada minuto. Lembretes não alimentam publicação automática. A geração principal tem reserva às 01h26 e 13h26. Cartões têm reserva nos minutos 08 e 38.
- Segunda-feira, conexões às 3h, importação do Contraponto às 9h e resumo às 9h30. Pautas às segundas e quintas às 10h.
- O [diário](../.github/workflows/historico.yml) está agendado para 00h37. Na amostra da auditoria, foi executado entre 7h31 e 14h40. Não há garantia de horário. Fecha até sete datas por execução a partir da versão registrada na página anterior. Consulte [o que fazer se faltar um dia](RECUPERACAO.md#falta-uma-data-no-diário).

[Consulta detalhada](CONSULTA.md) · [Registro de decisões](DECISOES.md) · [Histórico diário](https://github.com/Gryphon13/biblioteca-jogos/tree/historico)

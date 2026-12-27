# Como o Universo Gryphon funciona

[Guia passo a passo](MANUAL.md) · [Decisões](DECISOES.md) · [Para quem mantém o site](#para-quem-mantém-o-site) · [Recuperação](RECUPERACAO.md)

## Imagine que você quer indicar um disco

1. **Você procura o disco** na lupa. A ficha reúne informações do álbum, edições, nota e comentário. Sua coleção e suas indicações podem se sobrepor. É possível indicar algo que você ainda não tem.
2. **Você decide como falar dele.** Uma frase cabe na Mira. Uma história sobre a gravação rende uma pauta de Na vitrola. Uma descoberta que liga o disco a um jogo pode ganhar um Grifo nosso.
3. **Você salva o trabalho.** Um rascunho salvo na sua conta pode ser retomado em outro aparelho. Se a conexão caiu e só existe uma cópia local, volte ao aparelho onde escreveu. Não limpe o navegador.
4. **Você decide se o leitor já pode ver.** No Grifo nosso, publicar cria uma versão pública. É possível preparar a próxima revisão sem alterar a que está no ar.
5. **Você escolhe onde divulgar.** A Central aproveita as imagens e o texto para montar o carrossel. Você pode adaptar a legenda sem reescrever o original. Publicar no site, publicar no Instagram e enviar uma Carta são decisões separadas.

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
| Mac e iCloud | O Mac pede uma cópia do acervo. O iCloud sincroniza o arquivo com os aparelhos. | Confira a data dentro da cópia e se o arquivo abre em outro aparelho. |

## Por que uma notícia pode estar atrasada?

As notícias chegam em rodadas. O site procura a edição mais recente e pode usar uma anterior se a consulta falhar. Se uma única fonte parar, as demais ainda podem aparecer normalmente.

1. Abra **Curadoria → Integrações**. Compare os últimos horários e observe qual serviço está com aviso.
2. Se o problema for de um veículo, abra **Fontes de notícias**. Para um único canal, use **Canais de vídeo**. Confira se está ativo.
3. Se todas as fontes estiverem antigas, anote quando foi a última atualização e siga [Notícias ou preços](RECUPERACAO.md#notícias-ou-preços).
4. Se abriu o conteúdo e ele está correto, mas a imagem na conversa ainda é antiga, confira a prévia abaixo.

## Por que o WhatsApp às vezes mostra o símbolo do site?

Ao colar um link, o WhatsApp tenta ler o título e a imagem disponíveis naquele endereço. O texto depois do símbolo **#** ajuda o navegador a abrir a tela certa, mas pode não chegar ao programa que monta o cartão.

1. Publique a edição e teste a leitura sem login.
2. Espere a geração da página individual. Volte ao botão de compartilhar e copie o endereço atualizado.
3. Cole em uma conversa, sem enviar. Veja se o título e a foto são os da matéria. Se for só o símbolo do site, aguarde e consulte a Central de links.
4. Um aplicativo pode guardar uma prévia antiga. A correção da página não garante que mensagens antigas mudem.

---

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
| [ug-backup](../supabase/functions/ug-backup) | Exportação consistente. Exige acesso ao banco, Storage e validação do proprietário ou dispositivo. O verificador de dispositivo público vem desativado. |
| [ug-carta](../supabase/functions/ug-carta) | Inscrição, confirmação, cancelamento, prévia e lotes. Conferir `contacts.js`, `layout.js`, remetente, lista, autorização e cota. |
| [ug-channel](../supabase/functions/ug-channel) | Gestão de canais. Verificar `UG_OWNER_ID` e sessão. |
| [ug-contato](../supabase/functions/ug-contato) | Formulário. Verificar `UG_CONTACT_API_KEY`, `UG_SENDER`, `UG_CONTACT_TO` e Brevo. |
| [ug-instagram](../supabase/functions/ug-instagram) | Artes, acesso dos perfis e publicação. Revisar identificador fixo do dono, `UG_INSTAGRAM_ID`, `UG_INSTAGRAM_TOKEN`, `UG_META_APP_SECRET`, leitura profissional e Brevo. |
| [ug-link-preview](../supabase/functions/ug-link-preview) | Título e imagem de endereços públicos. Validar `UG_OWNER_ID`, sessão, limites e redirecionamentos. |
| [ug-monitor](../supabase/functions/ug-monitor) | Estado dos serviços, avisos e resumo de tarefas. Conferir `UG_OWNER_ID` e autorização das rotinas. |
| [ug-precos](../supabase/functions/ug-precos) | Preços físicos e notificações. Conferir lojas, autorização e Brevo. |

Conferir as variáveis do provedor usadas por cada pasta, a chave transacional `CP_BREVO_KEY` quando aplicável e o modo de autenticação do gateway. Manter validações internas. Uma mudança só no painel não entra no Git. Guardar a versão sanitizada e a razão junto da alteração.

### No Grifo e prévias

1. O [gerador](../publicacao/previas.mjs) usa conteúdo público. A [rotina principal](../.github/workflows/previas.yml) sincroniza `obra/`, `ensaio/` e `extra/`, mais `previas.json` e `sitemap.xml`. `extra/grifo-…` corresponde ao Grifo nosso. Despublicar retira a página na próxima geração. O histórico e o cache das redes podem conservar cópias. Não editar saídas geradas.
2. Depois do aceite do pedido, a [fila encadeada](../previas-encadeadas.sql) espera ao menos 90 segundos antes de pedir cartões ao [No Grifo](https://github.com/Gryphon13/nogrifo). Aceite do pedido não prova que a página já existe.
3. O segundo repositório usa `cartoes.py`, `direto.js` e páginas próprias para cartões estáticos. `404.html` e `go.js` resolvem atalhos dinâmicos. Manter [ir/go.js](../ir/go.js) em sintonia com o domínio curto. Verificar destino, origem e imagem antes de preferir um atalho.
4. Na troca de projeto, localizar referências ao domínio anterior e ao proprietário nos dois repositórios. Incluir `boot.js`, `index.html`, `ir/go.js`, `mac/acervo.py`, `scripts/acervo.py`, gerador, funções, banco e `cartoes.py`.

### Quando as tarefas rodam

Horários previstos em Brasília. Há atrasos possíveis. Conferir [agenda SQL](../banco/04-agenda.sql) e os arquivos de automação antes de atribuir uma falha.

- Portal nos minutos 12 e 42. A rodada de 12 inclui agenda e ofertas rápidas. Catálogos completos têm intervalo próprio. Preços físicos no minuto 17 e monitor no 36.
- Filas de prévias, cartões e Instagram a cada minuto. Lembretes não alimentam publicação automática. A geração principal tem reserva às 01h26 e 13h26. Cartões têm reserva nos minutos 08 e 38.
- Segunda-feira, conexões às 3h, importação do Contraponto às 9h e resumo às 9h30. Pautas às segundas e quintas às 10h.
- O [diário](../.github/workflows/historico.yml) fecha o dia anterior às 00h37. Consulta versões públicas e referencia o registro de decisões. Até sete datas por execução. Consulte o [plano de continuidade](RECUPERACAO.md) se houver lacunas.

[Consulta detalhada](CONSULTA.md) · [Registro de decisões](DECISOES.md) · [Histórico diário](https://github.com/Gryphon13/biblioteca-jogos/tree/historico)

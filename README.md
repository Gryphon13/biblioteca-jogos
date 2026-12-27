# Universo Gryphon

[Visitar o site](https://www.universogryphon.com.br/) · [Curadoria](https://www.universogryphon.com.br/#painel) · [Histórico por dia](https://github.com/Gryphon13/biblioteca-jogos/tree/historico) · [Rotinas](https://github.com/Gryphon13/biblioteca-jogos/actions)

O que o Gryphon anda jogando, lendo, ouvindo e assistindo. O site reúne um acervo pessoal, indicações e publicações autorais.

## Por onde começar

| Preciso de ajuda para… | Abra |
|---|---|
| Usar o site, organizar a coleção ou publicar | [Manual ilustrado, passo a passo](docs/MANUAL.md) |
| Entender onde ficam os dados e como funcionam os serviços | [Como o site funciona](docs/FUNCIONAMENTO.md) |
| Conhecer as escolhas editoriais e registrar uma decisão | [Identidade e decisões](docs/DECISOES.md) |
| Recuperar um item, trocar de Mac ou reconstruir o site | [Plano de recuperação](docs/RECUPERACAO.md) |
| Consultar filtros, capas, métricas e exemplos | [Consulta por assunto](docs/CONSULTA.md) |

## Para manutenção

A interface vem da raiz de main no GitHub Pages. As coletas ficam em edicoes e o diário em historico. O banco de dados, a identidade, o armazenamento e os serviços externos têm recuperação separada. Para um projeto vazio, siga [a sequência oficial](docs/RECUPERACAO.md#instalação-em-banco-vazio). Os antigos supabase.sql e universo.sql isolados não instalam a versão atual.

Ao trabalhar em cópia local, use servidor local com serviços simulados e saídas externas bloqueadas. Uma cópia do código ainda contém destinos de produção. Nunca use rascunhos privados ou dados de leitores como exemplos. Consulte [segurança](SECURITY.md).

Ao mudar uma regra, registre a decisão, atualize o guia correspondente e rode os [testes da documentação](tests/test_documentacao.py). As instruções do [No Grifo](https://github.com/Gryphon13/nogrifo) complementam o plano principal.

## Capas

No editor de cada jogo, informe uma URL HTTPS, escreva um caminho para uma imagem colocada em `covers/`, ou envie um JPG/PNG/WebP depois de entrar na conta. As fotos originais não são usadas como capas automaticamente porque várias incluem cômodos e metadados de localização; os recortes também não são nítidos o bastante para vários jogos.

## Dados

A lista inicial está em `data/games.json`. Editar jogos exige a conta verificada do proprietário. O navegador conserva as alterações locais e as sincroniza com o Supabase quando conectado. O editor de jogos envia o arquivo escolhido para uma pasta pública. Qualquer pessoa com o link pode abrir a foto. Use uma cópia sem dados pessoais ou localização. Uma entrada de PlayStation e outra de Switch do mesmo jogo podem ter notas e progresso diferentes.

## Troféus

`data/trophies.json` guarda, para cada jogo de PlayStation, os troféus obtidos e o total, também separados em platina, ouro, prata e bronze. As contagens foram conferidas no perfil público [PSNProfiles (Gryphon_13)](https://psnprofiles.com/Gryphon_13) em 17/12/2026; tempo jogado e datas de última sessão existentes vêm do [Exophase (Gryphonn)](https://www.exophase.com/user/Gryphonn/). Para atualizar, peça uma nova importação. Os campos de troféus no editor continuam disponíveis para anotações manuais. Capas desses jogos, em `covers/`, vêm das imagens das listas de troféus. As demais capas (`covers/rawg-*.jpg`) vieram do [RAWG](https://rawg.io/), cujo plano gratuito exige o link de crédito que fica no rodapé do site.

## Versões do mesmo jogo

Com **Versões juntas** (padrão), o mesmo jogo em vários consoles da mesma plataforma aparece num único card, com um botão para cada versão. Cada versão continua com status, nota e anotações próprios. **Versões separadas** volta a mostrar um card por versão.

## Classificação rápida

O botão **Classificar rapidamente** (só para o proprietário) mostra um jogo por vez entre os que ainda estão sem console, sem formato ou "Para organizar". Na mesma tela dá para marcar console, formato, status, prioridade, nota, campanha, expansões, impressões e escrever anotações. Tudo é salvo na hora; o próximo jogo só abre quando você toca em **Próximo**.

Em todo o site (classificação rápida e editor), tocar numa opção já marcada desmarca, inclusive as estrelas da nota.

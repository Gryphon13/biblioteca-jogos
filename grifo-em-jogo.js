// O identificador continua o mesmo se o canal mudar de @.
export const channel = {
  id: 'UCkSz5VTIJ0uRkW4ILs3hYeg',
  name: 'Grifo em Jogo',
  handle: '@GrifoEmJogo',
  get url(){return 'https://www.youtube.com/'+this.handle},
  intro: 'Grifo em Jogo é o espaço do Universo Gryphon dedicado às minhas aventuras nos videogames. Gameplays, transmissões ao vivo, descobertas e partidas com meus filhos, do console ao celular.'
};

export function channelCall(){
  return `<a class="ug-game-channel" href="${channel.url}" target="_blank" rel="noopener noreferrer">
    <img src="covers/grifo-em-jogo.jpg" width="1060" height="175" loading="lazy" alt="">
    <span>${channel.intro}
      <span class="ug-channel">Ver no YouTube · ${channel.handle} ↗</span>
    </span>
  </a>`;
}

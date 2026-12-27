// Os nomes dos arquivos mudam no site do jogo. A pauta e a página usam o mesmo catálogo.
const versions={
  'aurelio-torretti':'70719cb3f27f',
  'obscurus':'6dfc6376a5fe',
  'aldric-mourne':'5f25614ca408',
  'wulfric-drathe':'33d30611ebd2',
  'magister-vauquelin':'edfe85907e39',
  'lucretia-voss':'dae46b006b87'
};
export const cardImage=id=>'https://nodawntcg.com/assets/launch/card-'+id+'.'+versions[id]+'.webp';

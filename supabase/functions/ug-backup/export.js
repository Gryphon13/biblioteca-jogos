// Lista fechada de campos editoriais. Nenhuma sessão, conta ou contribuição de visitante.
export const columns={
  "cp_articles": "id,status,content,published_at,updated_at,revision",
  "cp_desk": "id,revision,base,content,status,changed_at,synced_at,synced_revision,substack_id,conflict,resolved",
  "cp_history": "id,revision,content,status,changed_at",
  "cp_images": "article,position,jpeg",
  "ug_grifos":"id,content,revision,published_at,updated_at,featured",
  "ug_grifo_desk":"id,content,revision,updated_at",
  "ug_grifo_history":"id,content,revision,updated_at",
  "ug_extra":"id,title,body,alt,jpeg,revision,published_at,updated_at,featured",
  "ug_letter_issues":"week,version,subject,body,layout,approved,sent_count",
  "ug_letter_history":"week,version,saved,subject,body,layout",
  "ug_rank_versions":"post,revision,content,saved_at",
  "ug_envios":"post,revision,state,due,updated,link,collaboration,manual,archive",
  "ug_wa_groups":"code,name,active",
  "cp_replies":"id,article,reply",
  "own_contributions":"id,entry,target,title,kind,alias,message,score,link,cover,created_at,approved_at",
  "games": "id,data,updated_at",
  "picks": "id,work_id,quote,picked_at",
  "pinned_news": "url,title,source,image,summary,date,pinned_at,display_order,annotation",
  "ug_channels": "channel,name,area,topic,state,priority,shorts,lives,language,priority_videos",
  "ug_connections": "id,origin,imdb,candidate,relation,target,state,modality,automatic,found_at",
  "ug_divulgacao": "id,content,status,revision,updated_at,approved_at",
  "ug_editorial_links": "url,title,source,area,image,image_frame,archive_video,video,date,slot,featured_at,annotation",
  "ug_mira": "id,escolhas,dismissed,extras",
  "ug_hidden_video": "work,video",
  "ug_links": "slug,title,target,kind,active,expires,created,updated,origin,custom",
  "ug_market_links": "id,key,label,url",
  "ug_news_sources": "name,language,priority",
  "ug_story_captions": "post,caption",
  "ug_watch": "key,title,platform,target,condition,notified_at,created_at",
  "works": "id,kind,title,creator,cover,link,editions,rating,description,published,collected,genres,reference_cover,recommended,watched,watch_status,personal_note,personal_mark,external_score,score_url,score_date,services,watch_url,services_date"
};
const clean=v=>Array.isArray(v)?v.join(' | '):v===true?'Sim':v===false?'Não':String(v??'');
function cell(x){
  const s=clean(x);
  return '"'+(/^[\s\u0000-\u001f]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
}
function csv(rows,cols){
  return '\uFEFF'+[Object.keys(cols),...rows.map(row=>Object.values(cols).map(key=>row[key]))].map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
const book={Título:'title',Tipo:'kind',Autor:'creator',Edições:'editions',Gêneros:'genres',Nota:'rating',Anotações:'personal_note',Descrição:'description',Link:'link',Capa:'cover','Capa de referência':'reference_cover',Acervo:'collected',Indicação:'recommended',Publicado:'published',Assistido:'watched',Situação:'watch_status',Serviços:'services',Assistir:'watch_url',Referência:'score_url',ID:'id'};
export function contents(data,stamp,covers=[]){
  const games=data.games.map(x=>x.data);
  const w=data.works;
  const files={
    'universo.json':JSON.stringify({format:'universo-gryphon-2',covers,exportedAt:stamp,counts:Object.fromEntries(Object.entries(data).map(([k,r])=>[k,r.length])),data}),
    'Jogos.csv':csv(games.filter(g=>!g.deletedAt).map(g=>({
      ...g,console:[g.console,...(Array.isArray(g.extraConsoles)?g.extraConsoles:[])].filter(Boolean).join(' / ')
    })),{Título:'title',Plataforma:'platform',Console:'console',Formato:'format',Status:'status',Prioridade:'priority',Nota:'rating',Campanha:'completion',Expansões:'expansions',Anotações:'notes',Troféus:'trophiesEarned',Capa:'cover',ID:'id'}),
    'LPs.csv':csv(w.filter(x=>x.collected&&x.kind==='LP'),book),
    'Leituras.csv':csv(w.filter(x=>x.collected&&['Livro','HQ','Mangá'].includes(x.kind)),book),
    'Jogos-de-mesa.csv':csv(w.filter(x=>x.collected&&['Board game','RPG de mesa'].includes(x.kind)),book),
    'Indicacoes.csv':csv(w.filter(x=>x.recommended),book),
    'Todas-as-fichas.csv':csv(w,book),
    'Contraponto.csv':csv(data.cp_desk.map(x=>({...x.content,status:x.status,id:x.id})),{Título:'title',Situação:'status',Original:'original',Ampliação:'expanded',Música:'track',Artista:'artist',YouTube:'youtube',Spotify:'spotify',Tidal:'tidal',Substack:'substack_url',ID:'id'}),
    'Grifo-nosso.csv':csv(data.picks.map(p=>({...p,title:w.find(x=>x.id===p.work_id)?.title})),{Data:'picked_at',Obra:'title',Frase:'quote',ID:'work_id'}),
    'LEIA-ME.txt':'Universo Gryphon · '+stamp+'\r\nAbra os CSV no Numbers ou Excel (UTF-8, separador ponto e vírgula). Todas-as-fichas inclui rascunhos. Os volumes ficam separados. O JSON preserva as tabelas e os IDs para recuperação assistida, inclusive histórico, imagens internas do Contraponto e jogos excluídos. A pasta covers contém os objetos do armazenamento do site, identificados pelo manifesto no JSON. Inclui edições e histórico da Carta sem leitores, versões de rankings e registro editorial de publicações. Não reative filas ou envios ao restaurar. Capas externas e mídias das lojas são referências. Não inclui contas, senhas, comentários de terceiros ou arquivos locais ainda não sincronizados. Guarde esta pasta em local privado.\r\n'
  };
  return files;
}

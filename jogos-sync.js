// O cartão público é uma projeção sem anotações. Nunca é uma base de edição.
export function mergePublic(games,rows,pending,normalize){
  const byId=new Map(rows.map(row=>[row.id,normalize(row.data)]));
  const merged=games.map(game=>{
    const other=byId.get(game.id);
    byId.delete(game.id);
    return pending.has(game.id)?game:other||game;
  });
  return merged.concat([...byId.values()]);
}

// Uma leitura incompleta não autoriza gravar. Ordenar por id também evita
// trocar itens de página quando outra aba altera a data de um jogo.
export async function readGames(api,table){
  const remote=[],seen=new Set(),size=500;
  for(;;){
    const batch=await api('/rest/v1/'+table+'?select=id,data,updated_at&order=id&limit='+size+'&offset='+remote.length,
      {access:table==='games',headers:{Accept:'application/json'}});
    if(!Array.isArray(batch))throw Error('Acervo indisponível');
    for(const row of batch){
      if(!row?.id||row.data?.id!==row.id||seen.has(row.id))throw Error('Repetir a leitura do acervo');
      seen.add(row.id);
      remote.push(row);
    }
    if(batch.length<size)return remote;
  }
}

export function refreshRefused(error){
  return error?.status===401||error?.status===403||
    error?.status===400&&(/^(refresh_token_(not_found|already_used)|session_(not_found|expired)|invalid_grant|user_banned)$/.test(error.code)
      ||/invalid refresh token|refresh token not found/i.test(error.message));
}

const time=value=>Date.parse(value)||0;

// versions conserva a revisão que o autor viu ao editar, inclusive offline.
// A versão de uma edição pendente só avança depois da confirmação do servidor.
export async function syncGames({api,owner,current,games,pending,versions,conflicts,normalize}){
  const verify=()=>{if(!current())throw Error('A sessão mudou')};
  const rows=await readGames(api,'games');
  verify();
  const remote=new Map(rows.map(row=>[row.id,row]));
  const byId=new Map(games.map(g=>[g.id,g]));
  for(const row of rows){
    const game=byId.get(row.id);
    if(game&&pending.has(row.id))continue;
    const value=normalize(row.data);
    if(game)Object.assign(game,value);
    else games.push(value);
    versions.set(row.id,row.updated_at);
    conflicts.delete(row.id);
  }
  // Importação inicial. Um INSERT sem upsert não substitui uma linha omitida
  // por paginação nem uma versão criada em outro aparelho durante a leitura.
  for(const game of games)if(!remote.has(game.id))pending.add(game.id);
  for(const id of [...pending]){
    const game=byId.get(id),other=remote.get(id);
    if(!game)continue;
    if(other){
      if(JSON.stringify(normalize(other.data))===JSON.stringify(game)){
        // Inclui confirmação perdida depois de o servidor aceitar a gravação.
        versions.set(id,other.updated_at);
        conflicts.delete(id);
        pending.delete(id);
        continue;
      }
      const stale=versions.has(id)?versions.get(id)!==other.updated_at:time(other.updated_at)>=time(game.updatedAt);
      if(stale){
        conflicts.set(id,other);
        continue;
      }
    }
    const stamp=game.updatedAt;
    const body={data:game,updated_at:stamp||new Date().toISOString()};
    if(!other)Object.assign(body,{owner_id:owner,id});
    const match=other?'&id=eq.'+encodeURIComponent(id)+'&updated_at=eq.'+encodeURIComponent(other.updated_at):'';
    verify();
    const result=await api('/rest/v1/games?select=id,updated_at'+match,{
      method:other?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(body)
    });
    verify();
    if(!Array.isArray(result)||result.length!==1||result[0].id!==id||!result[0].updated_at)
      throw Error('O jogo mudou durante o envio');
    versions.set(id,result[0].updated_at);
    conflicts.delete(id);
    if(game.updatedAt===stamp)pending.delete(id);
  }
}

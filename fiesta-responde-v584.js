/* V5.84 La Fiesta Responde */
(()=>{'use strict';const api=window.PTT_V584_BRIDGE;if(!api)return;
const TYPES={energy:['🔥','¡LA FIESTA ESTÁ ENCENDIDA!'],song:['🎵','¡LA CANCIÓN DEL PÚBLICO!'],guests:['📸','¡USTEDES SON PROTAGONISTAS!']};
let eventId=null,channel=null,card=null,mode='manual',lastId=null,stats=null,checking=false,playing=false,autoBusy=false;
// V584_STABLE: la automatizacion requiere un DJ conectado; sin ejecutor servidor no es permanente.
let pending=null,pendingTimer=null;
const $=(q,root=document)=>root.querySelector(q);
function show(type,title=''){if(!api.screen()||api.blocked()||playing)return false;const meta=TYPES[type];if(!meta)return false;
 playing=true;const node=document.createElement('section');node.className='v584-show';node.setAttribute('aria-live','polite');
 const icon=document.createElement('span');icon.textContent=meta[0];const h=document.createElement('h2');h.textContent=meta[1];const p=document.createElement('p');p.textContent=title||'¡Gracias por ser parte de esta fiesta!';node.append(icon,h,p);document.body.append(node);
 setTimeout(()=>{node.remove();playing=false},5000);return true;}
function consume(state){if(!state?.show_id||state.show_id===lastId)return;lastId=state.show_id;
 const age=Date.now()-Date.parse(state.last_show_at||'');if(!Number.isFinite(age)||age<0||age>7000)return;
 if(api.blocked()||playing){pending={state,expires:Date.now()+Math.max(0,7000-age)};return;}show(state.show_type,stats?.top_song_title&&state.show_type==='song'?stats.top_song_title:'');}
function flushPending(){if(!pending)return;const item=pending;if(Date.now()>item.expires){pending=null;return;}if(api.screen()&&!api.blocked()&&!playing){pending=null;show(item.state.show_type,stats?.top_song_title&&item.state.show_type==='song'?stats.top_song_title:'');}}
function status(msg){const n=card&&$('[data-status]',card);if(n)n.textContent=msg;}
function render(){if(!card)return;$('[data-mode]',card).value=mode;const n=$('[data-stats]',card);if(stats)n.textContent=`🔥 ${stats.reactions||0} reacciones · 🎵 ${stats.votes||0} votos · 📸 ${stats.approved_content||0} aprobaciones (últimos 5 min)`;}
async function saveMode(value){const ev=api.event(),db=api.db();if(!ev||ev.owner_id!==api.owner())return status('Evento no autorizado');
 const {data,error}=await db.from('events').select('party_director_config').eq('id',ev.id).single();if(error)return status(error.message);
 const next={...(data.party_director_config||{}),mode:value};const result=await db.from('events').update({party_director_config:next}).eq('id',ev.id).eq('owner_id',api.owner()).select('party_director_config').single();
 if(result.error)return status(result.error.message);mode=value;render();status('✅ Modo guardado');}
async function trigger(type,automatic=false){const ev=api.event();if(!ev?.id||!api.owner()||ev.owner_id!==api.owner())return;
 if(automatic&&api.blocked())return status('Hay otra proyección activa');
 const {data,error}=await api.db().rpc('trigger_party_show_v584',{p_event_id:ev.id,p_type:type,p_automatic:automatic});
 if(error)return status(error.message);if(!data?.accepted)return status('Esperando intervalo mínimo');consume(data.state);status('🎬 Celebración enviada');}
function makeCard(){if(card||!api.owner())return;const anchor=$('.event-manager');if(!anchor)return;card=document.createElement('section');card.className='card v584-panel';
 card.innerHTML='<h2>🎬 Director de la Fiesta</h2><label>Modo <select data-mode><option value="manual">🟡 Manual</option><option value="auto">🟢 Automático (DJ conectado)</option><option value="off">⚫ Desactivado</option></select></label><p data-stats>Esperando actividad…</p><div class="v584-buttons"><button type="button" data-show="energy">🔥 Encender la fiesta</button><button type="button" data-show="song">🎵 Canción del público</button><button type="button" data-show="guests">📸 Invitados</button></div><p data-status aria-live="polite"></p>';
 anchor.insertAdjacentElement('afterend',card);$('[data-mode]',card).addEventListener('change',e=>saveMode(e.target.value));card.addEventListener('click',e=>{const b=e.target.closest('[data-show]');if(b)trigger(b.dataset.show)});render();}
async function sync(){const ev=api.event(),db=api.db();if(!ev?.id||!db||checking)return;makeCard();if(eventId===ev.id)return;checking=true;
 try{if(channel)await db.removeChannel(channel);channel=null;eventId=ev.id;lastId=null;pending=null;stats=null;const {data,error}=await db.from('events').select('party_director_config,party_director_state').eq('id',ev.id).single();if(error)throw error;
 mode=data.party_director_config?.mode||'manual';lastId=data.party_director_state?.show_id||null;render();
 channel=db.channel('v584:'+ev.id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'events',filter:'id=eq.'+ev.id},p=>{if(p.new?.party_director_config?.mode){mode=p.new.party_director_config.mode;render()}consume(p.new?.party_director_state)}).subscribe();
 }catch(e){console.warn('V5.84',e)}finally{checking=false;}}
async function evaluate(){if(autoBusy||!eventId)return;autoBusy=true;try{
 const {data,error}=await api.db().rpc('get_party_energy_v584',{p_event_id:eventId});if(error)throw error;stats=data;render();
 if(mode!=='auto'||!api.owner()||api.event()?.owner_id!==api.owner()||api.blocked())return; // Requiere panel DJ abierto y autenticado.
 const type=(Number(data.approved_content)>=3)?'guests':(Number(data.top_song_votes)>=5)?'song':(Number(data.reactions)>=10)?'energy':null;
 if(type)await trigger(type,true);
 }catch(e){console.warn('V5.84 actividad',e)}finally{autoBusy=false;}}
setInterval(sync,2500);setInterval(evaluate,30000);setInterval(flushPending,500);setTimeout(()=>{sync();setTimeout(evaluate,2000)},1000);
})();

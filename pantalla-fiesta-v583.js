/* V5.83 integrated correction: synchronized scene controls and real secondary data. */
(()=>{'use strict';
const engine=window.PTT_V583_ENGINE;if(!engine)return;
const KEYS=['now','top','active','participation','qr'];
const LABELS={now:'🎵 Sonando',top:'🔥 Ranking musical',active:'🏆 Participantes',participation:'📊 Participación',qr:'📱 QR'};
const DEFAULT={mode:'alternate',layout:'protagonist',sections:KEYS,seconds:12,paused:false,featured:null};
const $=(s,scope=document)=>scope.querySelector(s);
let cfg={...DEFAULT},eventId=null,channel=null,card=null,busy=false,version='',featureId=null,sideSeq=0,sideKey='',sideAt=0,sideBusy=false;
function norm(raw){const c=raw&&typeof raw==='object'?raw:{};const sections=Array.isArray(c.sections)?KEYS.filter(k=>c.sections.includes(k)):KEYS;
 return {mode:['alternate','simultaneous'].includes(c.mode)?c.mode:'alternate',layout:['protagonist','mosaic','show'].includes(c.layout)?c.layout:'protagonist',sections:sections.length?sections:['now'],seconds:[8,12,15,20].includes(Number(c.seconds))?Number(c.seconds):12,paused:!!c.paused,featured:c.featured||null};}
function signature(c){return JSON.stringify([c.mode,c.layout,c.sections,c.seconds,c.paused]);}
function featureSignal(value){if(!value||typeof value!=='object'||!KEYS.includes(value.key)||typeof value.id!=='string')return;
 if(value.id===featureId)return;featureId=value.id;
 const age=Date.now()-Date.parse(value.at||'');if(Number.isFinite(age)&&age>=0&&age<10000&&cfg.sections.includes(value.key))engine.feature(value.key,Math.max(1000,10000-age));}
function apply(raw){const next=norm(raw),changed=signature(next)!==version;cfg=next;
 if(changed){version=signature(cfg);engine.setConfig(cfg);sideKey='';}
 const screen=$('#screenMode');if(screen){screen.dataset.v583Mode=cfg.mode;screen.dataset.v583Layout=cfg.layout;}
 featureSignal(cfg.featured);renderPanel();scheduleSide();}
function renderPanel(){if(!card)return;for(const k of ['mode','layout','seconds'])$(`[data-v583="${k}"]`,card).value=String(cfg[k]);
 $('[data-v583="paused"]',card).textContent=cfg.paused?'▶️ Reanudar':'⏸️ Pausar';
 card.querySelectorAll('[data-section]').forEach(x=>x.checked=cfg.sections.includes(x.value));
 $('[data-v583-preview]',card).textContent=`${cfg.mode==='alternate'?'Alternada':'Simultánea'} · ${cfg.layout} · ${cfg.sections.map(k=>LABELS[k]).join(' + ')} · ${cfg.seconds}s`;
}
function line(container,title,detail){const item=document.createElement('div');item.className='v583-data-row';const strong=document.createElement('strong');strong.textContent=title;const small=document.createElement('small');small.textContent=detail||'';item.append(strong,small);container.append(item);}
async function renderSide(){const screen=$('#screenMode'),scene=$('#screenScene');if(!screen||!scene||!engine.getScreen())return;
 const active=cfg.mode==='simultaneous'&&cfg.layout!=='show'&&cfg.sections.length>1;
 let side=$('.v583-side',scene);if(!active){side?.remove();sideKey='';return;}
 if(!side){side=document.createElement('aside');side.className='v583-side';scene.append(side);}
 const current=engine.getCurrent(),secondary=cfg.sections.find(k=>k!==current)||cfg.sections[0];
 const now=Date.now();if(sideBusy||secondary===sideKey&&now-sideAt<5000)return;
 sideBusy=true;const seq=++sideSeq;sideKey=secondary;sideAt=now;
 try{
  const d=engine.getData(),content=document.createElement('div');const heading=document.createElement('h3');heading.textContent=LABELS[secondary];content.append(heading);
  if(secondary==='now'){const x=d.playing;line(content,x?.title||'La fiesta sigue',x?.artist||'Pide tu canción');}
  else if(secondary==='top'){for(const x of d.songs)line(content,x.title||'Canción',`${x.artist||''} · ♥ ${Number(x.votes)||0}`);if(!d.songs.length)line(content,'Aún sin canciones','Participa desde tu celular');}
  else if(secondary==='qr'){const qr=document.createElement('div');qr.className='v583-mini-qr';content.append(qr);engine.drawQr(qr);line(content,'Escanea y participa','Pide · Vota · Comparte');}
  else {const entries=await engine.getSecondary(secondary);for(const x of entries)line(content,x.title,x.detail);if(!entries.length)line(content,'Esperando actividad','');}
  if(seq===sideSeq&&side.isConnected&&engine.getCurrent()===current){side.replaceChildren(...content.childNodes);}
 }catch(err){console.warn('V5.83 datos secundarios',err);if(side.isConnected)side.textContent='Información temporalmente no disponible';}
 finally{sideBusy=false;}
}
let sideScheduled=false;
function scheduleSide(){if(sideScheduled)return;sideScheduled=true;setTimeout(()=>{sideScheduled=false;renderSide();},80);}
async function save(change){const ev=engine.getEvent(),db=engine.getDb(),owner=engine.getOwner(),msg=card&&$('[data-v583-status]',card);
 if(!ev?.id||!db||!owner||ev.owner_id!==owner){if(msg)msg.textContent='Selecciona un evento autorizado.';return;}
 if(msg)msg.textContent='Guardando…';
 for(let attempt=0;attempt<3;attempt++){
  const {data,error:readError}=await db.from('events').select('party_screen_config').eq('id',ev.id).eq('owner_id',owner).single();
  if(readError){if(msg)msg.textContent=readError.message;return;}
  const before=data.party_screen_config||{},after={...before,...change};
  const {data:updated,error}=await db.from('events').update({party_screen_config:after}).eq('id',ev.id).eq('owner_id',owner).filter('party_screen_config','eq',JSON.stringify(before)).select('party_screen_config');
  if(error){if(msg)msg.textContent=error.message;return;}
  if(updated?.length){apply(updated[0].party_screen_config);if(msg)msg.textContent='✅ Guardado';return;}
 }
 if(msg)msg.textContent='Conflicto de edición; intenta de nuevo.';
}
function makePanel(){if(card||!engine.getOwner())return;const anchor=$('.event-manager');if(!anchor)return;
 card=document.createElement('section');card.className='v583-panel card';card.id='v583Control';
 card.innerHTML=`<h2>📺 Control Pantalla Fiesta</h2><div class="v583-row"><label>Presentación<select data-v583="mode"><option value="alternate">🔄 Alternada</option><option value="simultaneous">🧩 Simultánea</option></select></label><label>Diseño<select data-v583="layout"><option value="protagonist">⭐ Protagonista</option><option value="mosaic">🧩 Mosaico</option><option value="show">🎬 Show</option></select></label><label>Rotación<select data-v583="seconds"><option>8</option><option>12</option><option>15</option><option>20</option></select></label></div><strong>Qué mostrar</strong><div class="v583-sections">${Object.entries(LABELS).map(([k,v])=>`<label><input type="checkbox" data-section value="${k}">${v}</label>`).join('')}</div><div class="v583-row"><label>Destacar<select data-v583="featured">${Object.entries(LABELS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><button type="button" data-action="feature">⭐ Destacar 10 s</button><button type="button" data-v583="paused" data-action="pause">⏸️ Pausar</button><button type="button" data-action="save">💾 Guardar selección</button></div><div class="v583-preview" data-v583-preview aria-live="polite"></div><p data-v583-status aria-live="polite"></p>`;
 anchor.insertAdjacentElement('afterend',card);
 card.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(!action)return;
 if(action==='pause')save({paused:!cfg.paused});
 else if(action==='feature'){const key=$('[data-v583="featured"]',card).value;save({featured:{key,id:crypto.randomUUID?.()||String(Date.now()),at:new Date().toISOString()}});}
 else if(action==='save'){const sections=[...card.querySelectorAll('[data-section]:checked')].map(x=>x.value);if(!sections.length){$('[data-v583-status]',card).textContent='Selecciona al menos una sección.';return;}
 save({mode:$('[data-v583="mode"]',card).value,layout:$('[data-v583="layout"]',card).value,seconds:Number($('[data-v583="seconds"]',card).value),sections});}});
 renderPanel();}
async function sync(){const ev=engine.getEvent(),db=engine.getDb();if(busy||!ev?.id||!db)return;makePanel();if(eventId===ev.id)return;
 busy=true;try{if(channel)await db.removeChannel(channel);channel=null;eventId=ev.id;version='';featureId=null;
 const {data,error}=await db.from('events').select('party_screen_config').eq('id',ev.id).single();if(error)throw error;apply(data.party_screen_config);
 channel=db.channel('v583:'+ev.id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'events',filter:'id=eq.'+ev.id},p=>{if(p.new?.party_screen_config)apply(p.new.party_screen_config);}).subscribe();
 }catch(err){console.warn('V5.83 sincronización',err)}finally{busy=false;}}
window.PTT_V583={apply,refresh:()=>{scheduleSide();sync()}};
const scene=$('#screenScene');if(scene){new MutationObserver(mutations=>{
 // Ignore mutations caused solely by rendering the secondary panel.
 if(mutations.some(m=>m.target===scene&&[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&!n.classList?.contains('v583-side'))))scheduleSide();
 }).observe(scene,{childList:true});}
setInterval(sync,2500);setInterval(()=>{if(engine.getScreen())scheduleSide()},3000);
})();

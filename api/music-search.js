// V5.84.2: same-origin music catalog proxy (Vercel Node function)
module.exports = async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Método no permitido'})}
  const term=typeof req.query.term==='string'?req.query.term.trim():'';
  if(term.length<3||term.length>120)return res.status(400).json({error:'Búsqueda inválida'});
  const url=new URL('https://itunes.apple.com/search');
  for(const [k,v] of Object.entries({term,country:'CL',media:'music',entity:'song',limit:'8',lang:'en_us'}))url.searchParams.set(k,v);
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),6500);
  try{
    const response=await fetch(url.toString(),{signal:controller.signal,headers:{Accept:'application/json'}});
    if(!response.ok)throw new Error('Apple HTTP '+response.status);
    const data=await response.json();
    if(!data||!Array.isArray(data.results))throw new Error('Respuesta inválida');
    return res.status(200).json({resultCount:data.results.length,results:data.results});
  }catch(error){console.error('[music-search]',error.message);return res.status(502).json({error:'Catálogo temporalmente no disponible'})}
  finally{clearTimeout(timeout)}
};

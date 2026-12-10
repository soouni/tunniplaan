// Browser-only public key. Access is enforced by database RLS.
const base='https://vmfenaobchwqmzkvjbaz.supabase.co';
const key="sb_publishable_SaOsdvz1x6FsjFs7Nd6xQA_RBgUVU_7";
const id='00000000-0000-4000-8000-000000000001';
export function createCloud(fetcher=globalThis.fetch){
 let token=null;
 async function request(path,{method='GET',body,prefer,bearer=token}={}){
  const headers={apikey:key,'Content-Type':'application/json'};
  if(bearer)headers.Authorization='Bearer '+bearer;
  if(prefer)headers.Prefer=prefer;
  let r;
  try {
   r=await fetcher(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(12000)});
  } catch(error) {
   if(error.name==='TimeoutError')throw Error('Server ei vastanud õigel ajal. Proovi uuesti.');
   if(error instanceof TypeError)throw Error('Ühendus serveriga katkes. Proovi uuesti.');
   throw error;
  }
  if(path==='/auth/v1/token?grant_type=password'&&[400,401].includes(r.status))throw Error('Sisselogimine ebaõnnestus. Kontrolli e-posti aadressi ja parooli.');
  if(!r.ok)throw Error(r.status===401?'Sisselogimine ebaõnnestus või aegus.':'Serveri päring ebaõnnestus ('+r.status+').');
  return r.status===204||prefer?.includes('return=minimal')?null:r.json();
 }
 return {
  async recover(email, redirect){
   return request('/auth/v1/recover?redirect_to='+encodeURIComponent(redirect),{method:'POST',body:{email}});
  },
  async resetPassword(password, recoveryToken){
   return request('/auth/v1/user',{method:'PUT',body:{password},bearer:recoveryToken});
  },
  async login(email,password){
   token=null;
   const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
   token=s.access_token;
   try{const rows=await request('/rest/v1/schedule_admins?select=user_id');
    if(!rows.length)throw Error('Administraatori õigused puuduvad.');
   }catch(e){token=null;throw e;}
  },
  async logout(){try{if(token)await request('/auth/v1/logout',{method:'POST'});}finally{token=null;}},
  async versions(){return request('/rest/v1/schedule_versions?select=*&order=created_at.asc');},
  async publications(){return request('/rest/v1/schedule_publications?select=version_id');},
  async createVersion(v){const rows=await request('/rest/v1/schedule_versions',{method:'POST',prefer:'return=representation',body:{name:v.name,effective_from:v.effectiveFrom,data:v.data,events:v.data.events??[]}});return rows[0];},
  async publish(v){return request('/rest/v1/schedule_publications',{method:'POST',prefer:'return=representation',body:{version_id:v.id,name:v.name,effective_from:v.effectiveFrom,data:v.data,events:v.data.events??[]}});},
  async load(){const rows=await request('/rest/v1/schedule_drafts?id=eq.'+id+'&select=*');return rows[0]??null;},
  async initializeDraft(data,events){
   await request('/rest/v1/schedule_drafts?on_conflict=id',{
    method:'POST',prefer:'resolution=ignore-duplicates,return=minimal',
    body:{id,name:'Halliste tunniplaan',data,events}
   });
  },
  async save(data,events,revision){
   if(!Number.isSafeInteger(revision)||revision<1)throw Error('Vigane versiooninumber.');
   const rows=await request('/rest/v1/schedule_drafts?id=eq.'+id+'&revision=eq.'+revision,{method:'PATCH',prefer:'return=representation',body:{data,events,revision:revision+1,updated_at:new Date().toISOString()}});
   if(rows.length!==1)throw Error('Mustand on vahepeal muutunud või ligipääs puudub. Laadi serverist uuesti.');
   return rows[0];
  }
 };
}

export async function publishedForDate(date,fetcher=globalThis.fetch){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Vigane kuupäev.');
 const r=await fetcher(base+'/rest/v1/schedule_publications?select=*&effective_from=lte.'+encodeURIComponent(date)+'&order=effective_from.desc,published_at.desc,version_id.desc&limit=1',{headers:{apikey:key},cache:'no-store'});
 if(!r.ok)throw Error('Avaliku tunniplaani laadimine ebaõnnestus.');
 return (await r.json())[0]??null;
}

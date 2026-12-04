import { type Store, type RecordEntry, type Evidence } from './plan';

export const REPO = 'scstc/cutover-control';
const BASE = `https://api.github.com/repos/${REPO}`;
const RAW = `https://raw.githubusercontent.com/${REPO}/main/`;
const STATE = 'data/state.json';
export const publicUrl = (path:string) => RAW + path.split('/').map(encodeURIComponent).join('/');
export const evidenceUrl = (path:string) => `https://github.com/${REPO}/blob/main/${path.split('/').map(encodeURIComponent).join('/')}`;
const route = (path:string) => `${BASE}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
const headers = (token:string) => ({Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'});
export class ApiError extends Error { constructor(public status:number,message:string){super(message);} }

async function request(url:string,token:string,init:RequestInit={}) {
  const response = await fetch(url,{...init,headers:{...headers(token),...init.headers},cache:'no-store'});
  if(!response.ok) throw new ApiError(response.status,`GitHub 请求失败 (${response.status})。${response.status===401 || response.status===403?'请检查令牌有效期、仓库访问权限与 Contents 写权限。':'请刷新后重试。'}`);
  return response.json();
}
function validate(input:unknown):Store {
  if(!input || typeof input!=='object' || (input as Store).version!==1 || !(input as Store).records || Array.isArray((input as Store).records)) throw new Error('共享记录格式不正确，已停止更新。');
  return input as Store;
}
function bytes64(bytes:Uint8Array){let result='';for(let i=0;i<bytes.length;i+=16384) result+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(result);}
function decode(value:string){return new TextDecoder().decode(Uint8Array.from(atob(value.replace(/\s/g,'')),c=>c.charCodeAt(0)));}
export async function readPublic():Promise<Store>{
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),8000);
  try{
    const res=await fetch(`${publicUrl(STATE)}?t=${Date.now()}`,{cache:'no-store',signal:controller.signal});
    if(!res.ok)throw new Error('Raw read unavailable');
    return validate(await res.json());
  }catch{
    const fallback=new AbortController();const deadline=setTimeout(()=>fallback.abort(),8000);
    try{
      const res=await fetch(`${route(STATE)}?ref=main`,{cache:'no-store',headers:{Accept:'application/vnd.github+json'},signal:fallback.signal});
      if(!res.ok)throw new Error('Contents API unavailable');
      const raw=await res.json();return validate(JSON.parse(decode(raw.content)));
    }catch{throw new Error('共享进度读取失败，请确认网络可访问 GitHub 后重试。');}
    finally{clearTimeout(deadline);}
  }finally{clearTimeout(timeout);}
}
async function readAuth(token:string):Promise<{store:Store;sha:string}>{
  const res=await request(`${route(STATE)}?ref=main`,token);
  return {store:validate(JSON.parse(decode(res.content))),sha:res.sha};
}
export async function readAuthorized(token:string):Promise<Store>{return (await readAuth(token)).store;}
export async function authenticate(token:string){
  const user=await request('https://api.github.com/user',token);
  const repo=await request(BASE,token);
  if(repo.permissions?.push===false)throw new Error('该账号没有仓库写权限。');
  const {store}=await readAuth(token);
  return {login:String(user.login),store};
}
export const MAX_FILE=8*1024*1024;
export const supportedFile=(file:File)=>/\.(jpe?g|png|webp|gif|pdf|txt|log|json|md)$/i.test(file.name)&&file.size>0&&file.size<=MAX_FILE;

async function put(token:string,path:string,content:string,message:string,sha?:string){
  return request(route(path),token,{method:'PUT',body:JSON.stringify({message,content,branch:'main',...(sha?{sha}:{})})});
}
export async function saveTask(token:string,id:string,entry:RecordEntry,baseUpdatedAt:string,files:File[],onProgress:(text:string)=>void):Promise<Store>{
  let initial=await readAuth(token);
  if((initial.store.records[id]?.updatedAt??'')!==baseUpdatedAt)throw new Error('该任务刚被其他人员更新，请关闭并刷新后重新编辑。');
  if(files.some(file=>!supportedFile(file)))throw new Error('附件类型不支持或超过 8 MB。');
  const additions:Evidence[]=[];
  for(const [index,file] of files.entries()){
    onProgress(`上传证据 ${index+1}/${files.length}…`);
    const ext=file.name.match(/\.[a-z0-9]+$/i)?.[0].toLowerCase()??'.bin';
    const path=`evidence/${id}/${crypto.randomUUID()}${ext}`;
    await put(token,path,bytes64(new Uint8Array(await file.arrayBuffer())),`Add evidence for ${id}`);
    additions.push({path,name:file.name,type:file.type,size:file.size,uploadedAt:new Date().toISOString()});
  }
  onProgress('保存执行记录…');
  for(let attempt=0;attempt<3;attempt++){
    const {store,sha}=await readAuth(token);
    if((store.records[id]?.updatedAt??'')!==baseUpdatedAt)throw new Error('该任务已被其他人员更新，未覆盖远程记录。已上传附件请在仓库 evidence 目录核查。');
    const updated:Store={version:1,records:{...store.records,[id]:{...entry,evidence:[...entry.evidence,...additions],updatedAt:new Date().toISOString()}}};
    try{
      await put(token,STATE,bytes64(new TextEncoder().encode(JSON.stringify(updated,null,2)+'\n')),`Update cutover task ${id}`,sha);
      return updated;
    }catch(e){if(!(e instanceof ApiError)||![409,422].includes(e.status)||attempt===2)throw e;}
  }
  throw new Error('共享进度保存失败。');
}

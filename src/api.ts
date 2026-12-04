export const API='https://cutover-control-state.smart-change-2021.chatgpt.site';
export type Store={version:1;records:Record<string,{completedAt:string;operator?:string}>};
export const emptyStore:Store={version:1,records:{}};
export class ApiError extends Error {constructor(public status:number,message:string){super(message);}}
async function call<T>(path:string,token?:string,body?:object):Promise<T>{
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
  try{const res=await fetch(API+path,{method:body?'POST':'GET',cache:'no-store',signal:controller.signal,headers:{...(token?{Authorization:`Bearer ${token}`} :{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const result=await res.json();if(!res.ok)throw new ApiError(res.status,result.error||`请求失败 (${res.status})`);return result as T;}catch(e){if(e instanceof ApiError)throw e;throw new Error('无法连接共享进度服务，请检查网络后重试。');}finally{clearTimeout(timer);}
}
export const login=(password:string,operator:string)=>call<{token:string;operator:string;state:Store}>('/login',undefined,{password,operator});
export const readState=(token:string)=>call<Store>('/state',token);
export const confirmTask=(token:string,id:string,scriptConfirmed=false)=>call<Store>('/confirm',token,{id,scriptConfirmed});

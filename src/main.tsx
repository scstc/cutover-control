import React, {useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Activity,ArrowUpRight,CalendarClock,Check,CheckCircle2,ChevronRight,Clock3,Database,FileText,GitBranch,ImagePlus,Images,KeyRound,LayoutDashboard,RefreshCw,ShieldAlert,UploadCloud,X} from 'lucide-react';
import CountUp from './components/CountUp';
import { START,END,clock,dateClock,databases,emptyStore,milestones,recordFor,statusLabels,tasks,type Store,type Task,type Status,type RecordEntry,type Evidence } from './plan';
import { authenticate,readPublic,readAuthorized,saveTask,publicUrl,evidenceUrl,supportedFile,REPO } from './github';
import './styles.css';

type Tab='timeline'|'database'|'evidence';
const labels:Record<Tab,string>={timeline:'执行时间轴',database:'数据库验收',evidence:'证据归档'};
const icons = {timeline:CalendarClock,database:Database,evidence:Images};
const fmtSize=(n:number)=>n>=1048576?`${(n/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(n/1024))} KB`;
const taskTime=(task:Task)=>`${dateClock(task.start)}${task.end===task.start?'':` – ${task.start.slice(0,10)!==task.end.slice(0,10)?'次日 ':''}${clock(task.end)}`}`;
const errText=(e:unknown)=>e instanceof Error?e.message:'操作失败，请重试。';

function StatusBadge({status}:{status:Status}){return <span className={`status ${status}`}><span className="status-dot"/>{statusLabels[status]}</span>}

function Modal({title,subtitle,onClose,children}:{title:string;subtitle?:string;onClose:()=>void;children:React.ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal();return()=>{dialog.current?.close();}},[]);
  return <dialog ref={dialog} className="dialog" onCancel={e=>{e.preventDefault();onClose();}}>
    <div className="dialog-head"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button className="icon-btn" aria-label="关闭" onClick={onClose}><X size={20}/></button></div>{children}
  </dialog>
}

function LoginDialog({onClose,onConnect}:{onClose:()=>void;onConnect:(token:string,login:string,store:Store)=>void}){
  const [token,setToken]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const submit=async(e:React.FormEvent)=>{e.preventDefault();if(!token.trim())return;setBusy(true);setError('');try{const result=await authenticate(token.trim());onConnect(token.trim(),result.login,result.store);}catch(e){setError(errText(e));}finally{setBusy(false);}};
  return <Modal title="连接 GitHub 编辑权限" subtitle="浏览无需登录，更新任务需要仓库写权限。" onClose={onClose}><form onSubmit={submit} className="form">
    <label>Fine-grained personal access token<input autoFocus type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} required placeholder="github_pat_…"/></label>
    <p className="help">在 GitHub 创建仅授权 <strong>{REPO}</strong> 的令牌，Contents 权限选择 Read and write。令牌仅保存在本页面内存，不写入仓库或本地存储。</p>
    <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer" className="inline-link">创建 GitHub 令牌 <ArrowUpRight size={15}/></a>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <button className="primary full" disabled={busy||!token.trim()}>{busy?'正在验证…':'连接并授权编辑'}</button>
  </form></Modal>
}

function EvidenceCard({evidence,title}:{evidence:Evidence;title:string}){
  const [previewError,setPreviewError]=useState(false);
  const image=evidence.type.startsWith('image/')||/\.(png|jpe?g|webp|gif)$/i.test(evidence.path);
  return <a className="evidence-card" href={evidenceUrl(evidence.path)} target="_blank" rel="noreferrer">
    <div className="evidence-preview">{image&&!previewError?<img src={publicUrl(evidence.path)} alt={evidence.name} loading="lazy" onError={()=>setPreviewError(true)}/>:<FileText size={30}/>}</div>
    <div><span className="muted small">{title}</span><strong title={evidence.name}>{evidence.name}</strong><span className="muted small">{fmtSize(evidence.size)} · {dateClock(evidence.uploadedAt)}</span></div><ArrowUpRight size={16}/>
  </a>
}

function Editor({task,record,login,token,onClose,onSave}:{task:Task;record:RecordEntry;login:string;token:string;onClose:()=>void;onSave:(store:Store)=>void}){
  const [status,setStatus]=useState<Status>(record.status),[operator,setOperator]=useState(record.operator||login),[note,setNote]=useState(record.note),[files,setFiles]=useState<File[]>([]),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[error,setError]=useState('');
  const choose=(list:FileList|null)=>{if(!list)return;const incoming=Array.from(list);if(incoming.some(f=>!supportedFile(f))){setError('只支持图片、PDF、TXT、LOG、JSON、MD 文件，每个不超过 8 MB。');return;}if(files.length+incoming.length>8){setError('单次最多上传 8 个证据。');return;}setFiles(prev=>[...prev,...incoming]);setConsent(false);setError('');};
  const submit=async(e:React.FormEvent)=>{e.preventDefault();setError('');if(status==='done'&&!record.evidence.length&&!files.length){setError('完成任务前至少上传一个证据文件。');return;}if(files.length&&!consent){setError('请确认附件已脱敏。');return;}setBusy(true);try{
    const entry:RecordEntry={status,operator:operator.trim(),note:note.trim(),evidence:record.evidence,updatedAt:record.updatedAt,...(status==='done'?{completedAt:record.completedAt||new Date().toISOString()}:{})};
    const next=await saveTask(token,task.id,entry,record.updatedAt,files,setProgress);onSave(next);
  }catch(e){setError(errText(e));}finally{setBusy(false);setProgress('');}};
  const close=()=>{if(!busy)onClose();};
  return <Modal title={task.title} subtitle={`${taskTime(task)} · ${task.group}`} onClose={close}><form className="form" onSubmit={submit}>
    <label>执行状态<div className="status-options">{(Object.keys(statusLabels) as Status[]).map(s=><button type="button" className={status===s?'selected':''} key={s} aria-pressed={status===s} onClick={()=>setStatus(s)} disabled={busy}><StatusBadge status={s}/></button>)}</div></label>
    <label>执行人<input required maxLength={60} value={operator} onChange={e=>setOperator(e.target.value)} disabled={busy} placeholder="姓名或 GitHub 账号"/></label>
    <label>执行备注<textarea rows={3} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)} disabled={busy} placeholder="记录结果、问题或人工确认事项（请勿填写敏感信息）"/></label>
    {record.evidence.length>0&&<div className="saved-evidence"><span className="muted">已归档 {record.evidence.length} 个证据</span>{record.evidence.map(ev=><a href={evidenceUrl(ev.path)} key={ev.path} target="_blank" rel="noreferrer"><FileText size={14}/>{ev.name}<ArrowUpRight size={13}/></a>)}</div>}
    <label>完成证据 {status==='done'&&<span className="required">*</span>}<div className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)choose(e.dataTransfer.files);}}><UploadCloud size={25}/><strong>选择文件或拖到这里</strong><span>照片、截图、PDF、日志及报告 · 单个 ≤ 8 MB</span><input aria-label="选择完成证据" type="file" multiple accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.txt,.log,.json,.md" onChange={e=>{choose(e.target.files);e.target.value='';}} disabled={busy}/></div></label>
    {files.length>0&&<div className="file-list">{files.map((f,i)=><div key={`${f.name}-${i}`}><FileText size={16}/><span>{f.name}</span><small>{fmtSize(f.size)}</small><button type="button" className="icon-btn" aria-label={`移除 ${f.name}`} onClick={()=>setFiles(prev=>prev.filter((_,n)=>i!==n))} disabled={busy}><X size={15}/></button></div>)}</div>}
    <div className="privacy-note"><ShieldAlert size={17}/><div><strong>公开仓库警告</strong><p>备注及附件将公开存储。不得上传密码、令牌、客户数据、未脱敏截图或内部网络信息。</p></div></div>
    {files.length>0&&<label className="checkbox"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>确认附件已脱敏，可以公开</label>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <button className="primary full" disabled={busy||!operator.trim()}>{busy?progress||'保存中…':status==='done'?'保存并确认完成':'保存进度'}</button>
  </form></Modal>
}

function App(){
  const [store,setStore]=useState<Store>(emptyStore),[now,setNow]=useState(Date.now()),[tab,setTab]=useState<Tab>('timeline'),[filter,setFilter]=useState<'all'|Status>('all'),[search,setSearch]=useState(''),[token,setToken]=useState(''),[login,setLogin]=useState(''),[loginOpen,setLoginOpen]=useState(false),[activeTask,setActiveTask]=useState<Task|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[lastSync,setLastSync]=useState(''),[toast,setToast]=useState('');
  const saving=useRef(false),latestSave=useRef(0),authRef=useRef('');
  const refresh=async()=>{const began=Date.now();setLoading(true);try{const next=authRef.current?await readAuthorized(authRef.current):await readPublic();if(!saving.current&&began>=latestSave.current)setStore(next);setLastSync(new Date().toISOString());setError('');}catch(e){setError(errText(e));}finally{setLoading(false);}};
  useEffect(()=>{void refresh();const timer=setInterval(()=>{if(!saving.current)void refresh();},75000);const ticker=setInterval(()=>setNow(Date.now()),1000);return()=>{clearInterval(timer);clearInterval(ticker);};},[]);
  useEffect(()=>{if(!toast)return;const id=setTimeout(()=>setToast(''),4000);return()=>clearTimeout(id);},[toast]);
  const doneMilestones=milestones.filter(t=>recordFor(store,t.id).status==='done').length;
  const doneDB=databases.filter(t=>recordFor(store,t.id).status==='done').length;
  const entries=useMemo(()=>tasks.flatMap(t=>recordFor(store,t.id).evidence.map(e=>({task:t,evidence:e}))).sort((a,b)=>b.evidence.uploadedAt.localeCompare(a.evidence.uploadedAt)),[store]);
  const progress=Math.round((doneMilestones+doneDB)/tasks.length*100);
  const start=Date.parse(START),end=Date.parse(END),remaining=Math.max(0,(now<start?start:end)-now);
  const duration=`${String(Math.floor(remaining/3600000)).padStart(2,'0')}:${String(Math.floor(remaining/60000)%60).padStart(2,'0')}:${String(Math.floor(remaining/1000)%60).padStart(2,'0')}`;
  const current=milestones.filter(t=>Date.parse(t.start)<=now&&now<Date.parse(t.end));
  const next=milestones.find(t=>Date.parse(t.start)>now);
  const chooseTab=(t:Tab)=>{setTab(t);setFilter('all');setSearch('');};
  const openTask=(task:Task)=>{if(!token){setLoginOpen(true);return;}saving.current=true;setActiveTask(task);};
  const closeEditor=()=>{saving.current=false;setActiveTask(null);};
  const rows=(tab==='database'?databases:milestones).filter(t=>(filter==='all'||recordFor(store,t.id).status===filter)&&`${t.title} ${t.group} ${t.description}`.toLowerCase().includes(search.toLowerCase()));
  const renderTask=(task:Task)=>{const entry=recordFor(store,task.id);const isActive=Date.parse(task.start)<=now&&now<Date.parse(task.end);return <article className={`task ${entry.status==='done'?'task-done':''}`} key={task.id}>
    <div className="task-time"><span>{new Date(task.start).getTime()<Date.parse('2026-12-05T00:00:00+08:00')?'12/04':'12/05'}</span><strong>{clock(task.start)}</strong><small>{task.end!==task.start?`至 ${task.start.slice(0,10)!==task.end.slice(0,10)?'次日 ':''}${clock(task.end)}`:'切换节点'}</small></div>
    <div className={`task-line ${entry.status}`}><span>{entry.status==='done'?<Check size={13}/>:null}</span></div>
    <div className="task-main"><div className="task-title"><h3>{task.title}</h3>{isActive&&entry.status!=='done'&&<span className="now-pill">计划进行时段</span>}</div><p>{task.description}</p><div className="task-meta"><span>{task.group}</span><span><Images size={13}/>{entry.evidence.length} 份证据</span>{entry.operator&&<span>{entry.operator}</span>}{entry.completedAt&&<span className="green">完成于 {dateClock(entry.completedAt)}</span>}</div>{entry.note&&<p className="note">{entry.note}</p>}</div>
    <div className="task-actions"><StatusBadge status={entry.status}/><button onClick={()=>openTask(task)} className="task-button">{entry.status==='done'?'查看 / 更新':'记录进度'} <ChevronRight size={15}/></button></div>
  </article>};
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-icon"><GitBranch size={23}/></div><div><strong>迁移作战台</strong><span>CUTOVER CONTROL</span></div></div><div className="side-label">执行工作台</div>
      <nav>{(Object.keys(labels) as Tab[]).map(t=>{const Icon=icons[t];return <button key={t} className={tab===t?'active':''} onClick={()=>chooseTab(t)}><Icon size={19}/><span>{labels[t]}</span><span className="nav-count">{t==='timeline'?milestones.length:t==='database'?databases.length:entries.length}</span></button>})}</nav>
      <div className="side-bottom"><div className="side-progress"><span>总执行进度</span><b>{progress}%</b><div className="mini-track"><i style={{width:`${progress}%`}}/></div></div><div className="public-notice"><ShieldAlert size={16}/><span>公开归档<br/>仅上传脱敏证据</span></div><a href={`https://github.com/${REPO}`} target="_blank" rel="noreferrer">GitHub 仓库 <ArrowUpRight size={14}/></a></div>
    </aside>
    <main><header className="topbar"><div className="top-breadcrumb"><LayoutDashboard size={18}/><span>执行工作台</span><ChevronRight size={14}/><b>{labels[tab]}</b></div><div className="top-actions"><span className="sync-status"><span className={error?'indicator warn':'indicator'}/>{loading?'同步中':error?'同步异常':'GitHub 共享记录'}</span><button className="icon-btn refresh" title="刷新记录" aria-label="刷新记录" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={17} className={loading?'spin':''}/></button>{token?<button className="secondary" onClick={()=>{authRef.current='';setToken('');setLogin('');setToast('已退出编辑模式');}}><span className="indicator"/> {login} · 退出</button>:<button className="primary" onClick={()=>setLoginOpen(true)}><KeyRound size={16}/>授权编辑</button>}</div></header>
      <div className="content"><section className="overview"><div className="headline"><div className="eyebrow"><span className="live-dot"/> 2026 / 12 / 04 — 12 / 05 <span className="eyebrow-divider"/> <span>UTC+8 北京时间</span></div><h1>信创迁移作战台<span className="title-accent">.</span></h1><p>从停服、数据同步到全量回归，逐项记录执行结果与证据。</p></div><div className="countdown"><div className="countdown-label"><Clock3 size={15}/> {now<start?'距离切换开始':now<end?'剩余执行窗口':'执行窗口已结束'}</div><div className="clock">{duration}</div><div className="countdown-bottom">{current.length?`计划时段 · ${current.map(t=>t.title).join(' / ')}`:next?`下一节点 · ${clock(next.start)} ${next.title}`:'请继续完善最终验收记录'}</div></div></section>
      <section className="metrics" aria-label="执行总览"><div className="metric"><div className="metric-label"><Activity size={18}/>关键节点<span>计划任务</span></div><div className="metric-value"><CountUp to={doneMilestones} duration={.35} trigger="load"/> <small>/ {milestones.length}</small></div><div className="metric-footer"><div className="mini-track"><i style={{width:`${doneMilestones/milestones.length*100}%`}}/></div><span>{Math.round(doneMilestones/milestones.length*100)}%</span></div></div><div className="metric"><div className="metric-label"><Database size={18}/>逐库验收<span>迁移范围</span></div><div className="metric-value"><CountUp to={doneDB} duration={.35} trigger="load"/> <small>/ {databases.length}</small></div><div className="metric-footer"><div className="mini-track"><i style={{width:`${doneDB/databases.length*100}%`}}/></div><span>{Math.round(doneDB/databases.length*100)}%</span></div></div><div className="metric"><div className="metric-label"><ImagePlus size={18}/>留存证据<span>已归档</span></div><div className="metric-value"><CountUp to={entries.length} duration={.35} trigger="load"/> <small>份</small></div><div className="metric-footer"><span><CheckCircle2 size={14}/> 完成必须有证据</span></div></div></section>
      {error&&<div className="notice" role="alert"><ShieldAlert size={17}/>{error} <button onClick={()=>void refresh()}>重试</button></div>}
      <section className="panel"><div className="panel-top"><div><div className="panel-kicker">{tab==='timeline'?'PLAN / EXECUTE':tab==='database'?'DATABASE / VERIFY':'EVIDENCE / ARCHIVE'}</div><h2>{labels[tab]}</h2><p>{tab==='timeline'?'10 个关键节点，以实际记录为准。未完成项不会自动标记完成。':tab==='database'?'12 + 1 个迁移库，逐库同步，逐库核验。':'所有已留存的执行证据。'}</p></div><div className="panel-count">{tab==='timeline'?`${doneMilestones} / ${milestones.length}`:tab==='database'?`${doneDB} / ${databases.length}`:entries.length}</div></div>
      {tab!=='evidence'?<><div className="filter-bar"><div className="filters">{(['all','pending','running','done','blocked'] as const).map(s=><button key={s} aria-pressed={filter===s} className={filter===s?'chosen':''} onClick={()=>setFilter(s)}>{s==='all'?'全部':statusLabels[s]}</button>)}</div><input className="search" aria-label="搜索任务" placeholder="搜索任务…" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="task-list">{rows.length?rows.map(renderTask):<div className="empty">没有符合条件的任务</div>}</div></>:<div className="evidence-grid">{entries.length?entries.map(({task,evidence})=><EvidenceCard evidence={evidence} title={task.title} key={evidence.path}/>):<div className="empty evidence-empty"><Images size={32}/><h3>还没有证据归档</h3><p>记录任务完成时上传照片、截图或验收报告。</p><button className="secondary" onClick={()=>chooseTab('timeline')}>返回执行时间轴 <ChevronRight size={14}/></button></div>}</div>}
      </section><footer><span>计划时间：2026-12-04 18:00 — 2026-12-05 15:00</span><span>{lastSync?`最后同步 ${dateClock(lastSync)}`:'共享记录尚未同步'} · GitHub Pages</span></footer></div>
    </main>
    <nav className="mobile-nav">{(Object.keys(labels) as Tab[]).map(t=>{const Icon=icons[t];return <button key={t} className={tab===t?'active':''} onClick={()=>chooseTab(t)}><Icon size={20}/>{labels[t]}</button>})}</nav>
    {loginOpen&&<LoginDialog onClose={()=>setLoginOpen(false)} onConnect={(t,l,s)=>{authRef.current=t;latestSave.current=Date.now();setToken(t);setLogin(l);setStore(s);setLoginOpen(false);setToast('已连接 GitHub，可以记录进度和上传证据');}}/>}
    {activeTask&&<Editor key={activeTask.id} task={activeTask} record={recordFor(store,activeTask.id)} token={token} login={login} onClose={closeEditor} onSave={s=>{latestSave.current=Date.now();setStore(s);setLastSync(new Date().toISOString());setToast('已保存并同步到 GitHub');closeEditor();}}/>}
    {toast&&<div className="toast" role="status"><CheckCircle2 size={19}/>{toast}</div>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>);

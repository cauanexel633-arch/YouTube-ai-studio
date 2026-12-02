"use client";
import {useEffect,useState} from "react";
const API=process.env.NEXT_PUBLIC_API_URL||"http://localhost:8000";
type Project={id:string;name:string;style:string;target_age:string};
type Episode={id:string;status:string};
export default function Home(){
 const [projects,setProjects]=useState<Project[]>([]),[selected,setSelected]=useState("");
 const [name,setName]=useState("Minha primeira série infantil"),[description,setDescription]=useState("Aventuras educativas com personagens originais.");
 const [episodeTitle,setEpisodeTitle]=useState("A grande descoberta"),[premise,setPremise]=useState("Um grupo de amigos explora um jardim e aprende como as sementes crescem."),[minutes,setMinutes]=useState(20);
 const [episode,setEpisode]=useState<Episode|null>(null),[script,setScript]=useState<any>(null),[message,setMessage]=useState("Conectando à API...");
 async function request(path:string,body?:unknown){const r=await fetch(API+path,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});if(!r.ok)throw Error((await r.text())||r.statusText);return r.json()}
 async function load(){try{const rows=await request("/api/projects");setProjects(rows);if(!selected&&rows.length)setSelected(rows[0].id);setMessage("API conectada.")}catch{setMessage("API ainda não conectada. Inicie o backend e aplique as migrations.")}}
 useEffect(()=>{load()},[]);
 async function createProject(e:React.FormEvent){e.preventDefault();try{const p=await request("/api/projects",{name,description,target_age:"all_children",language:"pt-BR",style:"2d_cartoon"});await load();setSelected(p.id);setMessage("Série criada.")}catch(err){setMessage(String(err))}}
 async function createEpisode(e:React.FormEvent){e.preventDefault();try{const ep=await request("/api/episodes",{project_id:selected,title:episodeTitle,premise,target_minutes:minutes,made_for_kids:true});setEpisode(ep);setScript(null);setMessage("Episódio criado. Agora gere o roteiro.")}catch(err){setMessage(String(err))}}
 async function generateScript(){if(!episode)return;try{setMessage("Gerando roteiro com OpenRouter...");const data=await request("/api/episodes/"+episode.id+"/generate-script");setScript(data.script);setMessage("Roteiro gerado. Revise antes de produzir.")}catch(err){setMessage(String(err))}}
 async function preview(){if(!episode)return;try{setMessage("Renderizando preview 2D...");const data=await request("/api/episodes/"+episode.id+"/render-preview",{});setMessage("Preview criado: "+data.storage_uri)}catch(err){setMessage("Render indisponível: "+String(err))}}
 return <main className="shell">
 <div className="row"><div style={{fontSize:40}}>🎨</div><div><h1 style={{margin:"0 0 5px"}}>YouTube AI Studio</h1><div className="muted">Estúdio de animação 2D • histórias, aventuras e educação</div></div></div>
 <section className="grid" style={{marginTop:28}}>
 <div className="panel"><div className="muted">Motor 2D</div><div className="stat">Godot 4</div><p className="muted">Puppet articulado, Skeleton2D e animações reutilizáveis.</p></div>
 <div className="panel"><div className="muted">Banco de dados</div><div className="stat">SQLite → Neon</div><p className="muted">Comece localmente sem custo; conecte Neon depois.</p></div>
 <div className="panel"><div className="muted">IA de roteiro</div><div className="stat">OpenRouter</div><p className="muted">Chave configurada somente no backend.</p></div>
 </section>
 <section className="grid" style={{marginTop:20}}>
 <div className="panel"><h2>1. Criar série</h2><form className="form" onSubmit={createProject}><label>Nome</label><input value={name} onChange={e=>setName(e.target.value)} required/><label>Descrição</label><textarea value={description} onChange={e=>setDescription(e.target.value)} rows={3}/><button className="btn">Criar projeto</button></form></div>
 <div className="panel"><h2>Projetos</h2>{projects.length===0?<p className="muted">Nenhuma série cadastrada.</p>:<select value={selected} onChange={e=>setSelected(e.target.value)}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>}<p className="muted">{message}</p></div>
 </section>
 <section className="panel" style={{marginTop:20}}><h2>2. Criar episódio</h2><form className="form" onSubmit={createEpisode}>
 <label>Título</label><input value={episodeTitle} onChange={e=>setEpisodeTitle(e.target.value)} required/>
 <label>Premissa</label><textarea value={premise} onChange={e=>setPremise(e.target.value)} rows={3} required/>
 <label>Duração alvo</label><select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}><option value={20}>20 minutos</option><option value={25}>25 minutos</option><option value={30}>30 minutos</option></select>
 <button className="btn" disabled={!selected}>Criar episódio</button></form>
 {episode&&<div style={{marginTop:16}}><p>Estado: <strong>{episode.status}</strong></p><div className="row"><button className="btn" onClick={generateScript}>Gerar roteiro com IA</button><button className="btn" onClick={preview}>Renderizar preview</button></div></div>}
 </section>
 {script&&<section className="panel" style={{marginTop:20}}><h2>Roteiro gerado</h2><p>{script.logline}</p><p className="muted">Objetivo educativo: {script.educational_goal}</p>{(script.scenes||[]).map((scene:any)=><div key={scene.scene_number} style={{padding:"12px 0",borderBottom:"1px solid #30394e"}}><strong>Cena {scene.scene_number}: {scene.location}</strong><p>{scene.visual_description}</p>{(scene.dialogue||[]).map((line:any,i:number)=><p key={i}><b>{line.character}:</b> {line.line}</p>)}</div>)}</section>}
 <section className="panel" style={{marginTop:20}}><h2>Pipeline de produção</h2><p className="muted">Personagens e cenários → roteiro → storyboard → animação → dublagem → sincronização labial → render → auditoria → aprovação humana → YouTube privado.</p><p className="muted">Publicação pública permanece bloqueada até a auditoria de segurança, originalidade e direitos.</p></section>
 </main>
}

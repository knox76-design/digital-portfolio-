const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let db,ITEMS=[],META={name:"Bryan James Amante",role:"BS Information Systems · Section 1C",bio:"",email:""},URLS=[];

/* storage (IndexedDB) */
const open=()=>new Promise((res,rej)=>{const r=indexedDB.open("portfolio-v1",1);r.onupgradeneeded=()=>{r.result.createObjectStore("items",{keyPath:"id",autoIncrement:true});r.result.createObjectStore("meta")};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const tx=(st,mode,fn)=>new Promise((res,rej)=>{const t=db.transaction(st,mode),r=fn(t.objectStore(st));t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)});
async function load(){
 ITEMS=await tx("items","readonly",s=>s.getAll())||[];
 const m=await tx("meta","readonly",s=>s.get("profile"));if(m)META=Object.assign(META,m);
}

/* theme, nav */
const root=document.documentElement;
try{const t=localStorage.getItem("theme");if(t)root.dataset.theme=t}catch(e){}
$("#themeBtn").onclick=()=>{const d=root.dataset.theme?root.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches;root.dataset.theme=d?"light":"dark";try{localStorage.setItem("theme",root.dataset.theme)}catch(e){}};
$("#menuBtn").onclick=()=>$("#nav").classList.toggle("open");
$$("#nav a").forEach(a=>a.addEventListener("click",()=>$("#nav").classList.remove("open")));
const links=$$("#nav a"),secs=links.map(a=>$(a.getAttribute("href")));
function onScroll(){const y=scrollY+120;let c=-1;secs.forEach((s,i)=>{if(s&&s.offsetTop<=y)c=i});links.forEach((a,i)=>a.classList.toggle("active",i===c));$("#top").style.display=scrollY>500?"block":"none"}
addEventListener("scroll",onScroll,{passive:true});onScroll();
$("#top").onclick=()=>scrollTo({top:0,behavior:"smooth"});
$("#yr").textContent=new Date().getFullYear();

/* forms */
const FORMS={
 docs:{title:"Post a document",f:[["title","Title","text",1],["cat","Category","select:Paper,Report,Certificate,Activity,Other",1],["desc","Description","textarea"],["file","File (PDF, image, Word, text…)","file"]]},
 projects:{title:"Add a project",f:[["title","Project name","text",1],["desc","Description","textarea"],["link","Link (https://…)","text"],["file","Attach a file (optional)","file"]]},
 skills:{title:"Add a skill",f:[["title","Skill","text",1],["level","Level (0–100)","number"]]},
 courses:{title:"Add a course",f:[["title","Course","text",1],["term","Term / year","text"]]},
 edu:{title:"Add education",f:[["period","Period (e.g. 2026 – Present)","text"],["title","School / program","text",1],["desc","Details","textarea"]]},
 profile:{title:"Edit profile",f:[["name","Your name","text",1],["role","Program / title","text"],["bio","About me","textarea"],["email","Contact email","email"]]}
};
const ov=$("#ov");
const closeForm=()=>{ov.classList.remove("show");ov.innerHTML=""};
ov.addEventListener("click",e=>{if(e.target===ov)closeForm()});
function openForm(kind){
 const d=FORMS[kind],pre=kind==="profile"?META:{};
 const fields=d.f.map(([k,l,t,r])=>{
  const v=esc(pre[k]||"");let el;
  if(t==="textarea")el=`<textarea id="f-${k}" rows="4">${v}</textarea>`;
  else if(t.startsWith("select:"))el=`<select id="f-${k}">${t.slice(7).split(",").map(o=>`<option>${o}</option>`).join("")}</select>`;
  else if(t==="file")el=`<input id="f-${k}" type="file">`;
  else el=`<input id="f-${k}" type="${t}"${t==="number"?' min="0" max="100"':""} value="${v}">`;
  return `<label for="f-${k}">${l}${r?" *":""}</label>${el}`}).join("");
 ov.innerHTML=`<form class="card modal" id="mf" novalidate><h3>${d.title}</h3>${fields}<div class="err" id="mf-err"></div><div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" id="mf-x">Cancel</button></div></form>`;
 ov.classList.add("show");$("#mf-x").onclick=closeForm;
 const first=ov.querySelector("input:not([type=file]),textarea");if(first)first.focus();
 $("#mf").onsubmit=async e=>{
  e.preventDefault();const err=$("#mf-err"),btn=e.target.querySelector(".btn");err.textContent="";
  const data={};
  for(const [k,l,t,r] of d.f){
   if(t==="file")continue;
   const v=$("#f-"+k).value.trim();
   if(r&&!v){err.textContent=l.split(" (")[0]+" is required.";return}
   if(v)data[k]=t==="number"?Math.max(0,Math.min(100,+v||0)):v;else data[k]="";
  }
  if(data.link&&!/^https:\/\//i.test(data.link)){err.textContent="Link must start with https://";return}
  if(data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)){err.textContent="Enter a valid email.";return}
  btn.disabled=true;btn.textContent="Saving…";
  try{
   if(kind==="profile"){await tx("meta","readwrite",s=>s.put(data,"profile"))}
   else{
    const fi=$("#f-file"),file=fi&&fi.files[0];
    const rec={...data,col:kind,created:Date.now()};
    if(file){rec.file=file;rec.fileName=file.name;rec.fileType=file.type||""}
    await tx("items","readwrite",s=>s.add(rec));
   }
   await load();render();closeForm();
  }catch(x){err.textContent="Could not save: "+(x&&x.message?x.message:"storage error");btn.disabled=false;btn.textContent="Save"}
 };
}
document.addEventListener("click",async e=>{
 const a=e.target.closest("[data-add]");if(a){openForm(a.dataset.add);return}
 const d=e.target.closest(".del");
 if(d){
  if(!d.dataset.sure){d.dataset.sure=1;d.textContent="Sure? Click again";setTimeout(()=>{d.dataset.sure="";d.textContent="Delete"},3000);return}
  await tx("items","readwrite",s=>s.delete(+d.dataset.id));await load();render();
 }
});

/* rendering */
const empty='<div class="empty">Nothing here yet. Use the + button to add something.</div>';
const delBtn=i=>`<button class="mini del" data-id="${i.id}">Delete</button>`;
function fileBits(i){
 if(!i.file)return"";
 const u=URL.createObjectURL(i.file);URLS.push(u);
 const img=/^image\//.test(i.fileType||"");
 return (img?`<img class="thumb" src="${u}" alt="${esc(i.title)}">`:"")+`<div class="row"><a class="mini" href="${u}" target="_blank" rel="noopener">Open ${esc(i.fileName||"file")}</a><a class="mini" href="${u}" download="${esc(i.fileName||"file")}">Download</a></div>`;
}
const fmt=t=>new Date(t).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});
function render(){
 URLS.forEach(u=>URL.revokeObjectURL(u));URLS=[];
 const by=c=>ITEMS.filter(i=>i.col===c),asc=a=>a.sort((x,y)=>x.created-y.created),dsc=a=>a.sort((x,y)=>y.created-x.created);
 ["docs","projects","skills","courses"].forEach(c=>$("#n-"+c).textContent=by(c).length);
 document.title=META.name+" · Academic Portfolio";
 $("#brand").textContent=META.name;$("#name").textContent=META.name;$("#role").textContent=META.role||"";$("#fn2").textContent=META.name;
 $("#avatar").textContent=META.name.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();
 $("#bio").hidden=!META.bio;$("#bio").textContent=META.bio||"";
 $("#formBody").hidden=!META.email;$("#noMail").hidden=!!META.email;

 const edu=asc(by("edu"));
 $("#l-edu").innerHTML=edu.length?`<div class="timeline">${edu.map(i=>`<div class="tl">${i.period?`<small>${esc(i.period)}</small>`:""}<h3>${esc(i.title)}</h3>${i.desc?`<p>${esc(i.desc)}</p>`:""}<div class="row">${delBtn(i)}</div></div>`).join("")}</div>`:empty;

 const q=$("#q").value.trim().toLowerCase(),cat=$("#cat").value;
 const docs=dsc(by("docs")).filter(i=>(cat==="all"||i.cat===cat)&&(!q||((i.title||"")+(i.desc||"")+(i.fileName||"")).toLowerCase().includes(q)));
 $("#l-docs").innerHTML=docs.length?docs.map(i=>`<div class="card item"><span class="tag">${esc(i.cat||"Document")}</span><span class="sans" style="font-size:13px;color:var(--muted)">${fmt(i.created)}</span><h3>${esc(i.title)}</h3>${i.desc?`<p>${esc(i.desc)}</p>`:""}${fileBits(i)}<div class="row">${delBtn(i)}</div></div>`).join(""):(by("docs").length?'<div class="empty">No documents match your search.</div>':empty);

 const pr=dsc(by("projects"));
 $("#l-projects").innerHTML=pr.length?pr.map(i=>`<div class="card item"><h3>${esc(i.title)}</h3>${i.desc?`<p>${esc(i.desc)}</p>`:""}${fileBits(i)}<div class="row">${/^https:\/\//i.test(i.link||"")?`<a class="mini" href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">Visit link</a>`:""}${delBtn(i)}</div></div>`).join(""):empty;

 const sk=asc(by("skills"));
 $("#l-skills").innerHTML=sk.length?sk.map(i=>`<div class="skill"><div class="t"><span>${esc(i.title)}</span><span>${i.level!==""&&i.level!=null?esc(i.level)+"% ":""}${delBtn(i)}</span></div><div class="track"><div class="fill" style="width:${+i.level||0}%"></div></div></div>`).join(""):empty;

 const co=asc(by("courses"));
 $("#l-courses").innerHTML=co.length?co.map(i=>`<div class="course"><b class="sans" style="font-size:15px">${esc(i.title)}</b><span>${esc(i.term||"")} ${delBtn(i)}</span></div>`).join(""):empty;
}
["input","change"].forEach(e=>{$("#q").addEventListener(e,render);$("#cat").addEventListener(e,render)});

/* contact */
$("#form").addEventListener("submit",e=>{
 e.preventDefault();
 const n=$("#fname").value.trim(),m=$("#femail").value.trim(),g=$("#msg").value.trim();
 const errs={name:n?"":"Please enter your name.",email:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)?"":"Please enter a valid email.",msg:g.length>=10?"":"Message should be at least 10 characters."};
 for(const k in errs)$("#e-"+k).textContent=errs[k];
 $("#ok").hidden=true;if(Object.values(errs).some(Boolean)||!META.email)return;
 location.href="mailto:"+META.email+"?subject="+encodeURIComponent("Message from your portfolio")+"&body="+encodeURIComponent(g+"\n\n— "+n+" ("+m+")");
 $("#ok").hidden=false;$("#form").reset();
});

/* backup / restore (one JSON file, includes your documents) */
const toB64=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b)});
$("#backup").onclick=async()=>{
 const btn=$("#backup");btn.textContent="Preparing…";
 try{
  const items=[];for(const i of ITEMS){const c={...i};delete c.id;if(i.file)c.file=await toB64(i.file);items.push(c)}
  const blob=new Blob([JSON.stringify({v:1,meta:META,items})],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="portfolio-backup-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
 }catch(x){}
 btn.textContent="⬇ Backup";
};
$("#restore").onclick=()=>$("#restoreFile").click();
$("#restoreFile").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 const n=$("#notice");
 try{
  const j=JSON.parse(await f.text());if(!j||!Array.isArray(j.items))throw 0;
  const items=await Promise.all(j.items.map(async i=>{const c={...i};if(typeof i.file==="string")c.file=await (await fetch(i.file)).blob();return c}));
  await tx("items","readwrite",s=>{s.clear();items.forEach(i=>s.add(i))});
  await tx("meta","readwrite",s=>s.put(Object.assign({},META,j.meta||{}),"profile"));
  await load();render();n.className="notice";n.textContent="Backup restored.";
 }catch(x){n.className="notice bad";n.textContent="That file isn’t a valid portfolio backup."}
 e.target.value="";
};

(async()=>{
 try{db=await open();await load()}
 catch(x){const n=$("#notice");n.className="notice bad";n.textContent="Your browser is blocking storage here, so posts can’t be saved. Try opening this file in Chrome, Edge or Firefox (not a private window)."}
 render();
})();
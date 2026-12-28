import {fields,groups,parse,readFile} from './parse.mjs'
const $=s=>document.querySelector(s),ext=location.protocol==='chrome-extension:',key='scoutResume'
if(ext){$('#back').hidden=true;$('#setup').hidden=true;await chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})}
const say=s=>$('#notice').textContent=s
function inputs(node,labels,data){
 for(const [k,label] of Object.entries(labels)){
 const l=document.createElement('label'),long=['skills','summary'].includes(k),v=document.createElement(long?'textarea':'input')
 if(long){v.rows=4;l.className='wide'}
 l.textContent=label;v.value=data[k]||'';v.name=k;v.autocomplete='off';l.append(v);node.append(l)
 }
}
function add(k,data={}){
 const div=document.createElement('div'),remove=document.createElement('button')
 div.className='record grid';inputs(div,groups[k],data)
 remove.textContent='Remove';remove.onclick=()=>div.remove()
 div.append(remove);$('#'+k).append(div)
}
function draw(p){
 $('#personal').replaceChildren();inputs($('#personal'),fields,p)
 for(const k in groups){$('#'+k).replaceChildren();for(const item of p[k]||[])add(k,item);$('#add'+k).onclick=()=>add(k)}
}
function extract(){
 const text=$('#text').value
 if(!text.trim())return say('No readable text. Paste the résumé text or enter fields manually.')
 draw(parse(text));say('Draft ready. Review fields before saving.')
}
$('#parse').onclick=extract
$('#file').onchange=async ev=>{
 const file=ev.target.files[0];if(!file)return
 say('Reading locally…');$('#save').disabled=true;ev.target.disabled=true
 try{$('#text').value=await readFile(file);extract()}catch{say('Could not read the file. Paste text or try another format.')}
 finally{$('#save').disabled=false;ev.target.disabled=false;ev.target.value=''}
}
const values=node=>Object.fromEntries([...node.querySelectorAll('[name]')].map(x=>[x.name,x.value.trim()]))
$('#save').onclick=async()=>{
 const p=values($('#personal'))
 for(const k in groups)p[k]=[...$('#'+k).children].map(values)
 try{if(ext)await chrome.storage.local.set({[key]:p});else localStorage.setItem(key,JSON.stringify(p))
 say(ext?'Saved in Chrome. Open the extension on an application page.':'Saved in this browser. Import into Chrome or use the Scout form.')}
 catch{say('Storage unavailable. Profile was not saved.')}
}
$('#clear').onclick=async()=>{
 if(!confirm('Delete the saved profile and draft in this browser storage?'))return
 if(ext)await chrome.storage.local.remove(key);else localStorage.removeItem(key)
 $('#text').value='';draw({});say('Profile deleted.')
}
draw(ext?(await chrome.storage.local.get(key))[key]||{}:JSON.parse(localStorage.getItem(key)||'{}'))

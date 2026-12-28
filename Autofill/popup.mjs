import {scan} from './scan.mjs'
const $=s=>document.querySelector(s)
const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
const status=s=>$('#status').textContent=s
$('#profile').onclick=()=>chrome.runtime.openOptionsPage()
$('#again').onclick=()=>location.reload()
async function run(){
 const url=new URL(tab.url)
 if(!['https:','http:'].includes(url.protocol))throw Error()
 const target={tabId:tab.id}
 if(url.origin==='http://127.0.0.1:8742'){
 $('#import').hidden=false
 $('#import').onclick=async()=>{
 const [{result:p}]=await chrome.scripting.executeScript({target,func:()=>location.origin==='http://127.0.0.1:8742'?JSON.parse(localStorage.getItem('scoutResume')||'null'):null})
 if(!p)return status('Save a résumé profile in Scout first.')
 if(!confirm('Replace your extension profile with this browser’s Scout profile?'))return
 await chrome.storage.local.set({scoutResume:p});location.reload()
 }
 }
 if(url.protocol!=='https:'&&url.origin!=='http://127.0.0.1:8742')return status('Use a secure HTTPS application page.')
 await chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})
 const p=(await chrome.storage.local.get('scoutResume')).scoutResume
 if(!p)return status('Add a résumé and review your profile to get started.')
 const [{result:r,documentId}]=await chrome.scripting.executeScript({target,func:scan})
 const choices=[]
 for(const field of r.found){
 const {id,key,index,label,type,options}=field
 const [group,prop]=key.split('.')
 let value=prop?p[group]?.[index]?.[prop]:p[key]
 if(!value||typeof value!=='string'||(options&&!options.some(o=>o.toLowerCase()===value.toLowerCase()))||(type==='date'&&!/^\d{4}-\d\d-\d\d$/.test(value))||(type==='month'&&!/^\d{4}-\d\d$/.test(value))){r.manual.push(label);continue}
 const l=document.createElement('label'),box=document.createElement('input'),v=document.createElement('span'),b=document.createElement('b')
 box.type='checkbox';box.checked=!prop&&!['summary','skills'].includes(key)
 l.className='match';b.textContent=label;v.append(b,document.createTextNode(value));l.append(box,v);$('#review').append(l)
 choices.push({box,id,value})
 }
 $('#review').hidden=!choices.length
 $('#remaining').textContent=r.manual.length+' fields to review manually'
 $('#manual').textContent=r.manual.join('\n')
 status(url.hostname+' · '+choices.length+' suggested fields. Check repeated entries carefully.')
 $('#fill').disabled=!choices.length
 $('#fill').onclick=async()=>{
 const data=Object.fromEntries(choices.filter(c=>c.box.checked).map(c=>[c.id,c.value]))
 const n=Object.keys(data).length
 if(!n)return status('Select at least one field.')
 $('#fill').disabled=true
 try{
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id,documentIds:[documentId]},func:scan,args:[data]})
 status('Filled '+result.filled.length+' of '+n+'. Review the page. Rescan if fields changed.')
 }catch{status('Page changed. Reopen Scout and scan again.')}
 }
}
run().catch(()=>status('Open Scout on an accessible application page and try again.'))

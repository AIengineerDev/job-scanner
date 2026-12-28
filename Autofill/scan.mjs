// Serialized by chrome.scripting. No profile is passed during discovery.
export function scan(selected=null){
 const clean=s=>(s||'').replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
 const found=[],manual=[],counts={},filled=[],skipped=[]
 const rules=[
 ['first',/^(?:first|given)(?: legal)? name$|^first$|^legal first name$/],
 ['last',/^(?:last|family) name$|^last$|^surname$|^legal last name$/],
 ['full',/^(?:full |legal |full legal |applicant |candidate )?name$/],
 ['email',/^(?:personal |contact )?e ?mail( address)?$/],
 ['phone',/^(?:primary |contact |mobile |cell |personal )?(?:mobile|phone|telephone|cell)( number)?$|^tel$/],
 ['linkedin',/^linked ?in( profile)?( url| link)?$/],
 ['github',/^git ?hub( profile)?( url| link)?$/],
 ['website',/^(personal )?(portfolio|website|web site)( url| link)?$/],
 ['location',/^(current |home )?location( city)?$/],['city',/^(current )?city( or town)?$/],
 ['state',/^state( or)?( province)?$|^province$/],['country',/^country( of residence)?( region)?$/],
 ['zip',/^(zip|postal)( code)?$/],['skills',/^(technical |key )?skills$/],
 ['summary',/^(professional |career |resume )summary$/],
 ['work.company',/^(current |most recent |previous )?(employer|company|organization)( name)?$/],
 ['work.title',/^(current |most recent |previous )?(job title|position title|position|role)$/],
 ['work.start',/^(employment |job |work )start date$/],['work.end',/^(employment |job |work )end date$/],
 ['school.school',/^(school|institution|college|university)( or)?( university| college| school)?( name)?$/],
 ['school.degree',/^(highest )?degree( earned| type)?$/],['school.major',/^(major|discipline|field of study|area of study)$/],
 ['school.year',/^(graduation year|year of graduation)$/]]
 const auto={'given-name':'first','family-name':'last',name:'full',email:'email',tel:'phone','postal-code':'zip','address-level2':'city','address-level1':'state','country-name':'country'}
 const roots=[document]
 for(const root of roots){
 for(const el of root.querySelectorAll('*')){
 if(el.shadowRoot)roots.push(el.shadowRoot)
 if(el.localName==='iframe'){try{if(el.contentDocument)roots.push(el.contentDocument);else manual.push('Embedded form — open separately')}catch{}}
 if(!['input','textarea','select'].includes(el.localName)||el.disabled||el.readOnly||!el.getClientRects().length||el.closest('[hidden],[inert],[aria-hidden=true]'))continue
 const win=el.ownerDocument.defaultView,style=win.getComputedStyle(el)
 if(style.visibility!=='visible'||style.opacity==='0')continue
 const type=el.type,attr=k=>el.getAttribute(k)||''
 const ref=attr('aria-labelledby').split(' ').map(id=>root.getElementById(id)?.textContent||'').join(' ').trim()
 const label=(attr('aria-label')||ref||el.labels?.[0]?.innerText||el.placeholder||el.name||el.id||type).trim().slice(0,150)
 if(/^(hidden|submit|button|reset|image)$/.test(type))continue
 if(el.value||el.checked){if(!['radio','checkbox'].includes(type)||el.checked)continue}
 if(!['text','tel','email','url','textarea','select-one','date','month','number'].includes(type)){manual.push(label);continue}
 const hint=clean(label).replace(/^(your |enter your |please enter your )/,'').replace(/ (optional|required)$/,'')
 const meta=clean(el.name+' '+el.id+' '+attr('autocomplete'))
 if(/\b(password|ssn|social security|dob|birth|race|gender|veteran|disability|salary|compensation|sponsor|visa|ethnicity|consent|authorization|reference|referral|emergency|captcha|password|otp|verification|payment|signature|tax|recruiter|passport|citizenship|religion|bank|card|manager|supervisor)\b/.test(hint+' '+meta)){manual.push(label);continue}
 let key=rules.find(([,re])=>re.test(hint))?.[0]
 if(!key&&(!attr('aria-label')&&!ref&&!el.labels?.length))key=auto[attr('autocomplete')]||rules.find(([,re])=>re.test(clean(el.name||el.id).replace(/^(job application |applicant |candidate |application )/,'')))?.[0]
 if(!key||typeof key!=='string'){manual.push(label);continue}
 const index=counts[key]||0;counts[key]=index+1
 const id=JSON.stringify([key,index,label,el.id,el.name,type])
 const options=el.options?Array.from(el.options).filter(o=>!o.disabled&&o.value).map(o=>o.text.trim()):null
 if(!selected){found.push({id,key,index,label,options,type});continue}
 if(!Object.hasOwn(selected,id))continue
 let value=selected[id]
 if(!value||typeof value!=='string'||el.value)continue
 if(options){
 const matches=[...el.options].filter(o=>!o.disabled&&o.value&&o.text.trim().toLowerCase()===value.toLowerCase())
 if(matches.length!==1){skipped.push(label);continue}
 value=matches[0].value
 }
 if(el.maxLength>0&&value.length>el.maxLength){skipped.push(label);continue}
 const proto=el.localName==='input'?win.HTMLInputElement.prototype:el.localName==='select'?win.HTMLSelectElement.prototype:win.HTMLTextAreaElement.prototype
 const set=Object.getOwnPropertyDescriptor(proto,'value').set
 set.call(el,value)
 if(el.value!==value||!el.validity.valid){set.call(el,'');skipped.push(label);continue}
 for(const ev of ['input','change'])el.dispatchEvent(new win.Event(ev,{bubbles:true,composed:true}))
 if(el.value===value)filled.push(label);else skipped.push(label)
 }
 }
 return {found,manual:[...new Set(manual)],filled,skipped}
}

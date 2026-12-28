export const fields={first:'First name',last:'Last name',full:'Full name',email:'Email',phone:'Phone',location:'Location',city:'City',state:'State / province',country:'Country',zip:'Postal code',linkedin:'LinkedIn',github:'GitHub',website:'Portfolio / website',summary:'Professional summary',skills:'Skills'}
export const groups={work:{company:'Employer',title:'Job title',start:'Start date',end:'End date'},school:{school:'School',degree:'Degree',major:'Field of study',year:'Graduation year'}}
export function parse(text){
 const lines=text.replace(/\r/g,'\n').split('\n').map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean)
 const header=lines.slice(0,9).join('\n'),p={work:[],school:[]}
 const name=lines.slice(0,4).map(x=>x.split(/[|•]/)[0].trim()).find(x=>/^[\p{L}\p{M}.'’-]+(?: [\p{L}\p{M}.'’-]+){1,5}$/u.test(x)&&!/resume|curriculum vitae|professional summary/i.test(x))
 if(name){
 p.full=name===name.toUpperCase()?name.toLowerCase().replace(/(^|[ -])\p{L}/gu,x=>x.toUpperCase()):name
 const parts=p.full.split(' ');p.first=parts[0];p.last=parts.at(-1)
 }
 p.email=text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0]
 p.phone=header.match(/(?:\+?\d{1,3}[ .-]?)?\(?\d{2,4}\)?[ .-]?\d{3,4}[ .-]?\d{3,5}\b/)?.[0]
 for(const [k,re] of Object.entries({linkedin:/(?:www\.)?linkedin\.com\/in\/[\w.%_-]+/i,github:/(?:www\.)?github\.com\/[\w.-]+/i})){
 const u=text.match(re)?.[0];if(u)p[k]='https://'+u
 }
 const site=header.replace(p.email||'','').replace(/\S*(?:linkedin|github)\.com\S*/gi,'').match(/\b(?:[\w-]+\.)+(?:com|dev|net|io|ai|me|org|co|app|tech|design)\b(?:\/[^\s|]*)?/i)?.[0]
 if(site)p.website='https://'+site
 const loc=header.match(/(?:^|[|•]\s*)([\p{L} .'-]{2,36}),\s*([A-Z]{2})(?:\s+(\d{5}))?(?=\s|$|[|•])/mu)
 if(loc){p.city=loc[1].trim();p.state=loc[2];p.zip=loc[3];p.location=p.city+', '+p.state}
 const headings={work:/^(?:(?:professional|relevant|work|employment|career) )?(?:experience|history|employment)$/i,school:/^(?:education|academic background|qualifications)$/i,skills:/^(?:(?:technical|core|key) )?(?:skills|competencies|technologies|expertise)$/i,summary:/^(?:professional |career |personal )?(?:profile|summary|objective|about me)$/i,other:/^(projects|publications|certifications?|languages|awards|references|volunteering|interests)$/i}
 let key='',sections={}
 for(const l of lines){
 const h=Object.keys(headings).find(k=>headings[k].test(l.split(':')[0].trim()))
 if(h){key=h;sections[key]??=[];if(l.includes(':'))sections[key].push(l.slice(l.indexOf(':')+1).trim());continue}
 if(key)sections[key].push(l)
 }
 for(const k of ['summary','skills'])p[k]=sections[k]?.join(k==='skills'?'\n':' ')
 const date=/(?:\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z.]*\s+|\b\d{1,2}\/)?(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:(?:[a-z.]+\s+|\d{1,2}\/)?(?:19|20)\d{2}|present|current|now)/i
 const work=sections.work||[]
 for(let i=0;i<work.length;i++){
 const match=work[i].match(date);if(!match)continue
 const [start,end]=match[0].split(/\s*(?:[-–—]|\bto\b)\s*/i)
 let a=work[i].slice(0,match.index).replace(/[|,·\s–-]+$/,'')||work[i-1]||''
 let [company,title]=a.split(/\s+(?:at|[-–—|@])\s+/i)
 title=title||(match.index?work[i+1]:work[i-2])||''
 if(/^(•|-)|^.{100}/.test(title))title=''
 if(/\b(engineer|director|designer|manager|analyst|scientist|lead|specialist|consultant|developer|architect|intern|officer|professor)\b/i.test(company)||/ at /i.test(a))[title,company]=[company,title]
 p.work.push({company:company.replace(/\s*\(clients:.*$/i,''),title:title.replace(/\s+(Remote|Hybrid|[A-Z][\w.]+(?: [A-Z]\w+){0,2}, [A-Z]{2})$/,''),start,end})
 }
 const edu=sections.school||[]
 for(let i=0;i<edu.length;i++){
 let s=edu[i]
 if(!/university|college|institut|school|academy|polytechnic|berkeley|\bMIT\b/i.test(s)||s.startsWith('•'))continue
 let d=edu[i+1]||''
 if(!/degree|[BM]\.?[AS]\b|master|bachelor|doctor|ph\.?d|diploma|MBA|associate/i.test(d))d=edu[i-1]||''
 const [degree,major]=d.split(/, | in /i)
 p.school.push({school:s.replace(/\s+\d{4}.*$/,''),degree,major,year:(s+' '+d).match(/(?:19|20)\d{2}/g)?.at(-1)})
 }
 return p
}
export async function readFile(file){
 if(file.size>12000000)throw Error('Choose a file smaller than 12 MB.')
 const data=new Uint8Array(await file.arrayBuffer())
 if(/\.pdf$/i.test(file.name)){
 const pdf=await import('./pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href
 const doc=await pdf.getDocument({data,isEvalSupported:false}).promise
 try{let lines=[]
 for(let i=1;i<=doc.numPages;i++){
 const page=await doc.getPage(i);let row='',y
 for(const t of (await page.getTextContent()).items){
 if(!t.str&&!t.hasEOL)continue
 if(row&&Math.abs(t.transform[5]-y)>4){lines.push(row);row=''}
 row+=t.str;y=t.transform[5]
 if(t.hasEOL){lines.push(row);row=''}
 }
 lines.push(row)
 }
 return lines.join('\n')}finally{await doc.destroy()}
 }
 if(/\.docx$/i.test(file.name)){
 const {unzipSync,strFromU8}=await import('./zip.mjs')
 let budget=16000000
 const parts=unzipSync(data,{filter:f=>/^word\/(document|header\d+|footer\d+)\.xml$/.test(f.name)&&(budget-=f.originalSize)>=0})
 if(!parts['word/document.xml'])throw Error('Cannot read this DOCX. Paste the text instead.')
 return Object.keys(parts).sort().reverse().map(k=>{
 const doc=new DOMParser().parseFromString(strFromU8(parts[k]),'application/xml')
 return Array.from(doc.getElementsByTagNameNS('*','p'),p=>Array.from(p.getElementsByTagNameNS('*','t'),n=>n.textContent).join('')).join('\n')
 }).join('\n')
 }
 if(/\.txt$/i.test(file.name))return new TextDecoder().decode(data)
 throw Error('Use PDF, DOCX, TXT or paste text.')
}

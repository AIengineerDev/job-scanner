import json, os, re, subprocess, time, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from urllib.request import Request,urlopen

import json,subprocess
def rpc(method,params,n):
 body=dict(jsonrpc='2.0',method=method,params=params)
 if n:body['id']=n
 raw=subprocess.check_output(['curl','-fsS','--max-time','15','-H','Content-Type: application/json','-H','Accept: application/json, text/event-stream','-d',json.dumps(body),'https://candidate.mcp.dice.com/mcp']).decode()
 if n:return json.loads(raw.split('data: ',1)[-1])['result']
def dice_call(keyword,remote):
 rpc('initialize',dict(protocolVersion='2025-03-26',capabilities={},clientInfo=dict(name='Scout',version='1.0')),1)
 rpc('notifications/initialized',{},0)
 args=dict(keyword=keyword,jobs_per_page=100,sort='datePosted',employer_types=['Direct Hire'])
 if remote:args['workplace_types']=['Remote']
 return rpc('tools/call',dict(name='search_jobs',arguments=args),3)
import html
from urllib.parse import urlsplit,parse_qs
careers={
 'UnitedHealth Group':'https://careers.unitedhealthgroup.com/',
 'TURING ENTERPRISES, INC.':'https://www.turing.com/jobs',
 'General Dynamics':'https://www.gd.com/careers',
 'EPAM Systems':'https://www.epam.com/careers',
 'Leidos':'https://careers.leidos.com/',
 'CVS Health':'https://jobs.cvshealth.com/',
 'Accenture LLP':'https://www.accenture.com/us-en/careers',
 'Aledade Inc.':'https://www.aledade.com/careers',
 'Lumen':'https://jobs.lumen.com/',
 'Coupa Software':'https://www.coupa.com/careers/'}
gh_sites={'anthropic':'https://www.anthropic.com/careers/jobs','stripe':'https://stripe.com/jobs/search','cloudflare':'https://www.cloudflare.com/careers/jobs/','gitlab':'https://about.gitlab.com/jobs/','databricks':'https://www.databricks.com/company/careers/open-positions'}
def stamp(value):
 if not value:return 0
 return int(datetime.fromisoformat(value.replace('Z','+00:00')).timestamp()*1000)
def greenhouse(slug,company,domain):
 data=json.loads(subprocess.check_output(['curl','-fsS','--compressed','--max-time','25','https://boards-api.greenhouse.io/v1/boards/'+slug+'/jobs?content=true']))
 rows=[]
 for j in data['jobs']:
  url=j['absolute_url']
  parts=urlsplit(url)
  official=parts.scheme=='https' and (parts.hostname==domain or (parts.hostname or '').endswith('.'+domain))
  desc=html.unescape(re.sub('<[^>]+>',' ',re.sub(r'</(?:p|li|h\d)>','\n',html.unescape(j.get('content') or ''))))
  loc=(j.get('location') or {}).get('name') or ''
  offices=list(dict.fromkeys(o['name'] for o in j.get('offices',[]) if o.get('name')))
  if slug=='cloudflare' and offices:
   loc='; '.join(offices)+' · '+loc
  rows.append(dict(offices=offices,id=slug+'/'+str(j['id']),company=company,domain=domain,source='Greenhouse',posting=f"https://job-boards.greenhouse.io/{slug}/jobs/{j['id']}",title=j['title'],location=loc,team=', '.join(d['name'] for d in j.get('departments',[])),mode='Remote' if re.search(r'\bremote\b',loc,re.I) else '',date=stamp(j.get('first_published')),career=url if official else gh_sites[slug],exact=official,desc=desc,contacts=[],api=False))
 return rows

dice_lock=threading.Lock()
dice_cache={}
def dice_jobs(keyword,remote):
 with dice_lock:
  k=(keyword,remote)
  if k in dice_cache and time.time()-dice_cache[k][0]<600:return dice_cache[k][1]
  r=dice_call(keyword,remote)
  data=r.get('structuredContent') or json.loads(r['content'][0]['text'])
  rows={}
  for j in data['data']:
   name=j.get('companyName') or 'Undisclosed'
   url=careers.get(name,'')
   loc=(j.get('jobLocation') or {}).get('displayName','')
   ident='dice/'+str(j.get('guid') or j['id'])
   rows[ident]=dict(id=ident,company=name,domain=urlsplit(url).hostname or '',career=url,source='Dice',posting=(j.get('detailsPageUrl') or '').split('?')[0],title=j['title'],location=loc,team='',mode=' / '.join(j.get('workplaceTypes') or (['Remote'] if j.get('isRemote') else [])),date=stamp(j.get('postedDate')),desc=j.get('summary') or '',contacts=[],api=False)
  if len(dice_cache)>=20:dice_cache.pop(next(iter(dice_cache)))
  dice_cache[k]=(time.time(),list(rows.values()))
  return dice_cache[k][1]

wd_sites={
 'nvidia':('wd5','NVIDIAExternalCareerSite','https://www.nvidia.com/en-us/about-nvidia/careers/'),
 'adobe':('wd5','external_experienced','https://careers.adobe.com/us/en'),
 'salesforce':('wd12','External_Career_Site','https://careers.salesforce.com/en/jobs/'),
 'capitalone':('wd12','Capital_One','https://www.capitalonecareers.com/search-jobs')}
def wd_page(slug,offset,query):
 region,site,career=wd_sites[slug]
 url=f'https://{slug}.{region}.myworkdayjobs.com/wday/cxs/{slug}/{site}/jobs'
 body=dict(appliedFacets={},limit=20,offset=offset,searchText=query)
 return json.loads(subprocess.check_output(['curl','-fsS','--max-time','10','-H','Content-Type: application/json','-H','Accept: application/json','-H','Accept-Language: en-US','-d',json.dumps(body),url]))
from datetime import timedelta
def workday(slug,company,domain):
 rows={}
 for offset,query in [(0,''),(20,''),(0,'AI'),(0,'remote')]:
  try: page=wd_page(slug,offset,query)['jobPostings']
  except Exception:
   if not rows:raise
   break
  for j in page:
   path=j['externalPath']
   if not path.startswith('/job/'):continue
   ref=(j.get('bulletFields') or [path.split('_')[-1]])[0]
   posted=j.get('postedOn','')
   num=re.search(r'(\d+)',posted)
   days=0 if 'Today' in posted else 1 if 'Yesterday' in posted else int(num[1]) if num else None
   date=int((datetime.now()-timedelta(days=days)).replace(hour=0,minute=0,second=0,microsecond=0).timestamp()*1000) if days is not None else 0
   loc=j.get('locationsText','')
   ident=slug+'/'+path.split('/')[-1]
   rows[ident]=dict(id=ident,company=company,source='Workday',posting=f'https://{slug}.{wd_sites[slug][0]}.myworkdayjobs.com/en-US/{wd_sites[slug][1]}{path}',domain=domain,title=j['title'],location=loc,team='',mode='Remote' if re.search(r'\bremote\b',loc+' '+j['title'],re.I) else '',date=date,posted=posted,career=wd_sites[slug][2],desc='Requisition '+ref+' · '+posted+'\nSearch for this reference on the employer’s careers page.',detailPath=path,contacts=[],api=False)
 return list(rows.values())
def wd_detail(job):
 slug=job['id'].split('/')[0]
 region,site,_=wd_sites[slug]
 url=f'https://{slug}.{region}.myworkdayjobs.com/wday/cxs/{slug}/{site}'+job['detailPath']
 info=json.loads(subprocess.check_output(['curl','-fsS','--max-time','12','-H','Accept: application/json',url]))['jobPostingInfo']
 return html.unescape(re.sub('<[^>]+>',' ',re.sub(r'</(?:p|li|h\d)>','\n',info['jobDescription'])))

boards = [
 ('Workday','nvidia','NVIDIA','nvidia.com'),
 ('Workday','salesforce','Salesforce','salesforce.com'),
 ('Workday','adobe','Adobe','adobe.com'),
 ('Workday','capitalone','Capital One','capitalonecareers.com'),
 ('Greenhouse','anthropic','Anthropic','anthropic.com'),
 ('Greenhouse','stripe','Stripe','stripe.com'),
 ('Greenhouse','gitlab','GitLab','gitlab.com'),
 ('Greenhouse','cloudflare','Cloudflare','cloudflare.com'),
 ('Greenhouse','databricks','Databricks','databricks.com'),
 ('Ashby','openai','OpenAI','openai.com'),
 ('Ashby','notion','Notion','notion.com'),
 ('Ashby','linear','Linear','linear.app'),
 ('Ashby','ramp','Ramp','ramp.com'),
 ('Ashby','perplexity','Perplexity','perplexity.ai'),
 ('Lever','spotify','Spotify','spotify.com'),
 ('Lever','zoox','Zoox','zoox.com'),
 ('Lever','matchgroup','Match Group','mtch.com'),
 ('Lever','palantir','Palantir','palantir.com')]
base='https://api.lever.co/v0/postings/'
def key(slug): return os.getenv('LEVER_KEY_'+slug.upper())
def fetch(board):
 source,slug,company,domain=board
 ash=source=='Ashby'
 url='https://api.ashbyhq.com/posting-api/job-board/'+slug if ash else base+slug+'?mode=json'
 try:
  if source=="Workday":return workday(slug,company,domain)
  if source=="Greenhouse":return greenhouse(slug,company,domain)
  data=json.loads(subprocess.check_output(['curl','-fsS','--compressed','--max-time','22',url]))
  rows=[]
  for j in data['jobs'] if ash else data:
   if not j.get('isListed',True): continue
   cat=j.get('categories',{})
   desc=j.get('descriptionPlain','') if ash else '\n\n'.join([j.get('descriptionPlain') or '',*[re.sub('<[^>]*>',' ',l['content']) for l in j.get('lists',[])],j.get('additionalPlain') or ''])
   contacts=[s.strip()[:500] for s in re.split(r'\n|(?<=\.) ',desc) if re.search(r'recruiter|hiring manager|talent acquisition|recruiting team',s,re.I) and re.search(r'@|linkedin.com/in/',s) and not re.search('accommodation|fraud|scam|disabilit|privacy',s,re.I)]
   address=(j.get('address') or {}).get('postalAddress') or {}
   extra=[x['location'] for x in (j.get('secondaryLocations') or []) if x.get('location')]
   rows.append(dict(region=address.get('addressRegion'),countryCode=address.get('addressCountry'),otherLocations=extra,id=slug+'/'+j['id'],company=company,domain=domain,source=source,title=j['title' if ash else 'text'],location=j.get('location') or cat.get('location',''),team=j.get('department') or cat.get('team',''),mode=j.get('workplaceType') or '',date=int(datetime.fromisoformat(j['publishedAt'].replace('Z','+00:00')).timestamp()*1000) if ash else j.get('createdAt',0),url=j['applyUrl'],posting=j.get('jobUrl' if ash else 'hostedUrl') or j['applyUrl'],desc=desc,contacts=contacts,api=bool(not ash and key(slug))))
  return rows
 except Exception as e:
  print(company,e,flush=True)
  return None
lock=threading.Lock()
cache={}
from urllib.parse import urljoin
directories={
 'openai':'https://openai.com/careers/search/',
 'linear':'https://linear.app/careers',
 'databricks':'https://www.databricks.com/company/careers/open-positions',
 'stripe':'https://stripe.com/careers/search'}
def index_roles(slug,page):
 # OpenAI renders each job as consecutive role and application anchors.
 links=[html.unescape(x) for x in re.findall(r'<a\b[^>]*?\bhref="([^"]+)"',page,re.I)]
 found={}
 for i,href in enumerate(links):
  if slug=='openai':
   m=re.fullmatch(r'https://jobs\.ashbyhq\.com/openai/([a-f0-9-]{36})/application',href)
   if not m or not i:continue
   href=links[i-1]
   if not re.fullmatch('/careers/[^/?#]+/',href) or href=='/careers/search/':continue
  else:
   pattern={'linear':r'/careers/([a-f0-9-]{36})','databricks':r'/company/careers/[^?#]+-(\d{7,})','stripe':r'/careers/listing/[^/]+/(\d+)'}[slug]
   m=re.fullmatch(pattern,href)
   if not m:continue
  found.setdefault(slug+'/'+m[1],set()).add(urljoin(directories[slug],href))
 return {key:next(iter(values)) for key,values in found.items() if len(values)==1}
def enrich_roles(slug,rows):
 if slug not in directories or not rows:return
 try:
  page=subprocess.check_output(['curl','-fsSL','--proto','=https','--compressed','--max-time','14',directories[slug]]).decode('utf8','replace')
  urls=index_roles(slug,page)
  for job in rows:
   if job['id'] in urls:job['employerRole']=urls[job['id']]
 except Exception as err:print('Directory unavailable',slug,err,flush=True)

def verified_stripe(job):
 if job.get('employerRole'):return job['employerRole']
 ident=job['id'].split('/')[1]
 if not ident.isdigit():return ''
 url='https://stripe.com/jobs/search?gh_jid='+ident
 try:
  raw=subprocess.check_output(['curl','-fsSL','--proto','=https','--compressed','--max-time','12','-w','\n%{url_effective}',url]).decode('utf8','replace')
  page,final=raw.rsplit('\n',1)
  target=final.split('?',1)[0]
  if re.fullmatch(r'https://stripe\.com/careers/listing/[^/]+/'+ident,target) and ('rel="canonical" href="'+target+'"') in page:
   job['employerRole']=target
   return target
 except Exception:pass
 return ''

def feed():
 global cache
 with lock:
  if time.time()-cache.get('time',0)>600:
   with ThreadPoolExecutor(10) as pool: results=list(pool.map(fetch,boards))
   with ThreadPoolExecutor(4) as pool:list(pool.map(enrich_roles,[b[1] for b in boards],results))
   cache=dict(time=time.time(),failed=[b[2] for b,r in zip(boards,results) if r is None],jobs=sorted([j for r in results if r for j in r],key=lambda j:j['date'] or 0,reverse=True))
  return cache

host='127.0.0.1:8742'
import sqlite3
def application_log(change=None):
 path=Path(__file__).with_name('applications.sqlite3')
 db=sqlite3.connect(path)
 try:
  with db:
   db.execute("CREATE TABLE IF NOT EXISTS applications (job_id TEXT PRIMARY KEY, company TEXT, title TEXT, applied INTEGER, updated REAL)")
   if change:
    db.execute("INSERT OR REPLACE INTO applications VALUES(?,?,?,?,?)",(change['id'],change['company'],change['title'],int(change['applied']),time.time()))
   return {k:bool(v) for k,v in db.execute("SELECT job_id, applied FROM applications")}
 finally:db.close()

class App(BaseHTTPRequestHandler):
 def reply(self,data,status=200):
  html=isinstance(data,bytes)
  self.send_response(status)
  self.send_header('Content-Type',('text/html' if html else 'application/json')+'; charset=utf-8')
  self.send_header('Cache-Control','no-store')
  self.end_headers()
  self.wfile.write(data if html else json.dumps(data).encode())
 def do_GET(self):
  if self.headers.get('Host')!=host:return self.send_error(403)
  if self.path=='/':return self.reply(Path(__file__).with_name('index.html').read_bytes())
  if self.path=='/applications':return self.reply(application_log())
  if self.path.startswith('/Autofill/'):
   name=self.path[10:]
   if name not in ('resume.html','resume.mjs','parse.mjs','style.css','zip.mjs','pdf.min.mjs','pdf.worker.min.mjs'):return self.send_error(404)
   data=(Path(__file__).parent/'Autofill'/name).read_bytes()
   self.send_response(200)
   self.send_header('Content-Type',{'html':'text/html','css':'text/css','mjs':'text/javascript'}[name.split('.')[-1]]+'; charset=utf-8')
   self.send_header('Content-Security-Policy',"default-src 'self'; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; form-action 'none'")
   self.send_header('Cache-Control','no-store')
   self.end_headers()
   self.wfile.write(data)
   return
  if self.path=='/jobs':return self.reply(feed())
  if self.path.startswith('/role?'):
   ident=parse_qs(urlsplit(self.path).query).get('id',[''])[0]
   job=next((j for j in cache.get('jobs',[]) if j['id']==ident and ident.startswith('stripe/')),None)
   if not job:return self.send_error(404)
   return self.reply({'url':verified_stripe(job)})
  if self.path.startswith('/detail?'):
   ident=parse_qs(urlsplit(self.path).query).get('id',[''])[0]
   job=next((j for j in cache.get('jobs',[]) if j['source']=='Workday' and j['id']==ident),None)
   if not job:return self.send_error(404)
   try:return self.reply({'description':wd_detail(job)})
   except Exception:return self.reply({'error':'Description unavailable'},503)
  if self.path.startswith('/dice?'):
   args=parse_qs(urlsplit(self.path).query)
   keyword=args.get('q',['AI'])[0][:120]
   try:return self.reply({'jobs':dice_jobs(keyword,args.get('remote')==['1'])})
   except Exception as err:
    print('Dice',err,flush=True)
    return self.reply({'error':'Dice unavailable'},503)
  self.send_error(404)
 def do_POST(self):
  if self.path=='/applications':
   if self.headers.get('Host')!=host or self.headers.get('Origin')!='http://'+host:return self.send_error(403)
   try:
    size=int(self.headers.get('Content-Length','0'))
    if not 0<size<=16384:return self.send_error(400)
    data=json.loads(self.rfile.read(size))
    if not isinstance(data.get('applied'),bool) or not all(isinstance(data.get(k),str) for k in ['id','company','title']):return self.send_error(400)
    application_log(data)
    return self.reply({'ok':True})
   except (ValueError,TypeError,AttributeError):return self.send_error(400)
  if self.headers.get('Host')!=host or self.headers.get('Origin')!='http://'+host or not self.path.startswith('/apply/'):return self.send_error(403)
  job=next((j for j in cache.get('jobs',[]) if j['id']==self.path[7:] and j['api']),None)
  size=int(self.headers.get('Content-Length',0))
  mime=self.headers.get('Content-Type','')
  if not job or not 0<size<10000000 or not mime.startswith('multipart/form-data;'):return self.reply({'ok':False},400)
  from urllib.parse import urlencode
  try:
   req=Request(base+job['id']+'?'+urlencode({'key':key(job['id'].split('/')[0])}),self.rfile.read(size),{'Content-Type':mime,'Accept':'application/json'})
   with urlopen(req,timeout=25) as r: ok=json.load(r).get('ok') is True
  except Exception: ok=False
  self.reply({'ok':ok})
if __name__=='__main__':
 server=ThreadingHTTPServer(('127.0.0.1',8742),App)
 threading.Thread(target=feed,daemon=True).start()
 if not os.getenv('NO_OPEN'):webbrowser.open('http://'+host)
 server.serve_forever()

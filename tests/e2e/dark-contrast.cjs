const { chromium } = require('playwright');
const pages=[['home','/'],['cal','/records'],['list','/records?view=list'],['detail','/records/demo-05'],['venues','/venues'],['my','/my'],['awards','/awards'],['settings','/settings'],['team','/settings/team'],['manual','/matches/manual'],['matches','/matches'],['edit','/records/demo-05/edit'],['nf','/nope'],['stats','/stats'],['badges','/badges'],['recap','/recap']];
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:360,height:800},deviceScaleFactor:1,serviceWorkers:'block',colorScheme:'dark'}); const p=await ctx.newPage();
 await ctx.route(/jsdelivr|thesportsdb/,r=>r.abort());
 await p.goto('http://localhost:4173/'); await p.evaluate(()=>{localStorage.clear(); localStorage.setItem('matchday:settings',JSON.stringify({favoriteTeam:'토트넘'}))});
 await p.goto('http://localhost:4173/settings'); await p.click('text=예시 기록 채우기'); await p.waitForTimeout(200);
 const only=process.argv[2];
 for(const [n,u] of pages){ if(only&&only!==n) continue;
  await p.goto('http://localhost:4173'+u); await p.waitForTimeout(600);
  const bad=await p.evaluate(()=>{
    const parse=c=>{const m=c.match(/[\d.]+/g); return m?m.map(Number):[0,0,0,0]};
    const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)};
    const bgOf=el=>{for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e); if(cs.backgroundImage&&cs.backgroundImage!=='none') return null; const c=parse(cs.backgroundColor); if(c.length<4||c[3]>0.5) return c;} return parse(getComputedStyle(document.body).backgroundColor)};
    const out=new Set();
    for(const el of document.querySelectorAll('body *')){
      const own=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()); if(!own) continue;
      const r=el.getBoundingClientRect(); if(!r.width||!r.height) continue;
      const cs=getComputedStyle(el); if(cs.visibility==='hidden'||+cs.opacity<0.3) continue;
      const bg=bgOf(el); if(!bg) continue; const fg=parse(cs.color);
      const L1=lum(fg),L2=lum(bg); const cr=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
      if(cr<3) out.add((el.className||el.tagName)+' "'+el.textContent.trim().slice(0,14)+'" '+cr.toFixed(1));
    }
    return [...out].slice(0,25);
  });
  console.log(n, bad.length, JSON.stringify(bad));
  await p.screenshot({path:`/tmp/m/dark-${n}.png`,fullPage:true});
 }
 await b.close();})();

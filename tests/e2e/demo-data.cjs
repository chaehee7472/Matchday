const { chromium } = require('playwright');
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:360,height:800},deviceScaleFactor:2,serviceWorkers:'block'}); const p=await ctx.newPage();
 await ctx.route(/jsdelivr|thesportsdb/,r=>r.abort()); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:4173/'); await p.evaluate(()=>{localStorage.clear(); localStorage.setItem('matchday:data',JSON.stringify({schemaVersion:1,records:[{id:'mine1',createdAt:'2026-12-01T00:00:00Z',updatedAt:'2026-12-01T00:00:00Z',competition:'EPL',source:'api',season:'2026-2027',round:15,matchDate:'2026-12-07',homeTeam:'Arsenal',awayTeam:'Everton',watchType:'home',title:'내 진짜 기록',rating:3,keywords:[],photoIds:[]}]})); localStorage.setItem('matchday:awards',JSON.stringify({weekly:{'10':{player:'내가뽑음'}},monthly:{}})); localStorage.setItem('matchday:settings',JSON.stringify({favoriteTeam:'토트넘'}))});
 await p.goto('http://localhost:4173/settings'); await p.waitForTimeout(400);
 await p.click('text=예시 기록 채우기'); await p.waitForTimeout(300);
 console.log(await p.innerText('.settings-message'), '|', await p.locator('.settings-card--demo button').innerText());
 for (const [n,u] of [['home','/'],['list','/records?view=list'],['stats','/stats'],['cal','/records']]) { await p.goto('http://localhost:4173'+u); await p.waitForTimeout(500); const sw=await p.evaluate(()=>document.documentElement.scrollWidth); console.log(n,'sw',sw); await p.screenshot({path:`/tmp/m/demo-${n}.png`,fullPage:true}); }
 await p.goto('http://localhost:4173/settings'); await p.waitForTimeout(300); await p.click('text=예시 기록만 지우기'); await p.waitForTimeout(300);
 const left=await p.evaluate(()=>({r:JSON.parse(localStorage.getItem('matchday:data')).records.map(x=>x.id),a:JSON.parse(localStorage.getItem('matchday:awards'))}));
 console.log(JSON.stringify(left)); console.log(errs); await b.close();})();

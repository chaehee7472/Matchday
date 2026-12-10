const { chromium } = require('playwright');
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:360,height:800},deviceScaleFactor:2,serviceWorkers:'block',acceptDownloads:true}); const p=await ctx.newPage();
 await ctx.route(/jsdelivr|thesportsdb/,r=>r.abort()); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:4173/'); await p.evaluate(()=>{localStorage.clear(); localStorage.setItem('matchday:settings',JSON.stringify({favoriteTeam:'토트넘'}))});
 await p.goto('http://localhost:4173/settings'); await p.click('text=예시 기록 채우기'); await p.waitForTimeout(300);
 await p.goto('http://localhost:4173/badges'); await p.waitForTimeout(400); console.log('badges sw',await p.evaluate(()=>document.documentElement.scrollWidth), await p.innerText('.badges-summary-count'));
 await p.screenshot({path:'/tmp/m/badges.png',fullPage:true});
 await p.goto('http://localhost:4173/recap'); await p.waitForTimeout(1200); console.log('recap img', await p.locator('.recap-preview img').count());
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('.recap-save')]); await dl.saveAs('/tmp/m/recap.png');
 await p.goto('http://localhost:4173/my'); await p.waitForTimeout(300); console.log((await p.innerText('.my-page-menu')).split('\n').slice(0,4).join(' / '));
 // celebration
 await p.goto('http://localhost:4173/records/demo-01'); await p.waitForTimeout(300);
 await p.evaluate(()=>{ history.replaceState({usr:{toast:'기록했어요'},key:'zz',idx:history.state?.idx??0},'') });
 await p.reload(); await p.waitForTimeout(1000); console.log('celebrate', await p.locator('.save-celebration').count());
 await p.screenshot({path:'/tmp/m/celebrate.png'});
 console.log(errs); await b.close();})();

const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 for (const v of ['kickoff','goal']) for (const [w,h] of [[360,740],[1280,800]]) {
  const p=await b.newPage({viewport:{width:w,height:h}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(`http://localhost:4173/?splash=${v}`);
  for (const t of [600,1500,2600]) { await p.waitForTimeout(t===600?600:t-(t===1500?600:1500)); await p.screenshot({path:`/tmp/sp-${v}-${w}-${t}.png`}); }
  await p.waitForTimeout(1500);
  console.log(v,w,'gone:',await p.locator('.splash').count()===0, errs);
  await p.close();
 }
 // no-param under webdriver: off
 const p=await b.newPage(); await p.goto('http://localhost:4173/'); await p.waitForTimeout(300); console.log('webdriver skip:',await p.locator('.splash').count()===0);
 // click skip
 await p.goto('http://localhost:4173/?splash=goal'); await p.waitForTimeout(300); await p.click('.splash'); await p.waitForTimeout(600); console.log('tap skip:',await p.locator('.splash').count()===0);
 // settings preview
 await p.goto('http://localhost:4173/settings'); await p.getByRole('radio',{name:'🥅 골 세리머니'}).click(); await p.waitForTimeout(200); console.log('preview:',await p.locator('.splash--goal').count(), await p.evaluate(()=>localStorage.getItem('matchday:splash')));
 await b.close();
})();

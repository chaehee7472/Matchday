const { chromium } = require('playwright');
require('fs').mkdirSync('/tmp/m',{recursive:true});
const now=new Date().toISOString();
const mk=(i,o)=>({id:'r'+i,createdAt:now,updatedAt:now,competition:'EPL',source:'api',season:'2026-2027',matchDate:'2026-12-0'+i,round:12+i,homeTeam:'Nottingham Forest',awayTeam:'Wolverhampton Wanderers',homeScore:2,awayScore:1,watchType:i%2?'home':'venue',venueId:'bonghwangdang',title:'아주 긴 제목이 들어간 기록 테스트입니다 '+i,rating:4,keywords:['역전승','새벽집관','치킨','키워드넷','다섯'],photoIds:[],content:'내용',template:{oneLiner:'한줄평',bestPlayer:'매디슨',worstPlayer:'누구'},...o});
const recs=[mk(1,{kickoff:'2026-11-30T19:30:00Z'}),mk(2,{kickoff:'2026-12-02T12:00:00Z'}),mk(3,{competition:'UCL',round:undefined,kickoff:'2026-12-02T20:00:00Z'}),mk(4,{matchDate:'2026-11-08',round:11,competition:'LALIGA',rating:5}),mk(5,{matchDate:'2026-10-18',round:8}),mk(6,{matchDate:'2025-12-20',season:'2025-2026',round:17}),mk(7,{matchDate:'2026-11-22',round:12,homeTeam:'Tottenham Hotspur',awayTeam:'Fulham'})];
(async()=>{
 const b=await chromium.launch(); const W=+process.argv[2]||360;
 const p=await b.newPage({viewport:{width:W,height:800},deviceScaleFactor:2});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 await p.goto('http://localhost:4173/'); await p.evaluate(r=>{localStorage.clear();localStorage.setItem('matchday:data',JSON.stringify({schemaVersion:1,records:r}));localStorage.setItem('matchday:settings',JSON.stringify({favoriteTeam:'노팅엄 포리스트'}));localStorage.setItem('matchday:awards',JSON.stringify({weekly:{'15':{player:'깁스화이트',manager:'아주긴감독이름입니다'}},monthly:{'2026-12':'쿨루세브스키'}}))},recs);
 const pages=[['home','/'],['cal','/records'],['list','/records?view=list'],['detail','/records/r1'],['venues','/venues'],['my','/my'],['awards','/awards'],['awardsm','/awards#m'],['settings','/settings'],['team','/settings/team'],['manual','/matches/manual'],['matches','/matches'],['edit','/records/r1/edit'],['nf','/nope'],['stats','/stats']];
 for (const [n,u] of pages){
  await p.goto('http://localhost:4173'+u.replace('#m','')); await p.waitForTimeout(500);
  if(n==='awardsm') { await p.click('.notebook-tab--monthly'); await p.waitForTimeout(200); }
  const over=await p.evaluate(()=>{const w=document.documentElement.clientWidth; const bad=[]; for(const el of document.querySelectorAll('body *')){const r=el.getBoundingClientRect(); if(r.width>0 && (r.right>w+1||r.left<-1)) bad.push(el.className||el.tagName);} return {sw:document.documentElement.scrollWidth,w,bad:[...new Set(bad)].slice(0,6)}});
  console.log(n, JSON.stringify(over));
  await p.screenshot({path:`/tmp/m/${W}-${n}.png`,fullPage:true});
 }
 console.log(errs); await b.close();
})();

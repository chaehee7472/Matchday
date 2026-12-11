const { chromium } = require('playwright');
const BASE='http://localhost:4173';
const results=[]; const ok=(id,name,pass,note='')=>{results.push({id,name,pass,note});console.log((pass?'PASS':'FAIL'),id,name,note)};
const ev=(i,r,o={})=>({idEvent:String(9000+i),strHomeTeam:['Tottenham Hotspur','Arsenal','Liverpool'][i%3],strAwayTeam:['Fulham','Chelsea','Everton'][i%3],intRound:String(r),strSeason:'2026-2027',strTimestamp:'2026-12-06T'+(i===0?'19:30':'15:00')+':00',dateEvent:'2026-12-06',intHomeScore:'2',intAwayScore:'1',strStatus:'FT',...o});
let apiMode='ok';
async function mock(ctx){ await ctx.route(/thesportsdb\.com/,async route=>{
  const u=new URL(route.request().url()); const r=+u.searchParams.get('r')||1;
  if(apiMode==='offline') return route.abort('internetdisconnected');
  if(apiMode==='slow'){ await new Promise(x=>setTimeout(x,9000)); }
  if(apiMode==='empty') return route.fulfill({json:{events:null}});
  if(apiMode==='broken') return route.fulfill({body:'not json',contentType:'text/plain'});
  if(apiMode==='partial') return route.fulfill({json:{events:[ev(0,r),{strHomeTeam:'X'},ev(2,r,{intHomeScore:null,intAwayScore:null,strStatus:'NS'})]}});
  return route.fulfill({json:{events:[ev(0,r),ev(1,r),ev(2,r)]}});
 });
 await ctx.route(/jsdelivr|fonts\./,r=>r.fulfill({body:'',contentType:'text/css'}));
 await ctx.route(/r2\.thesportsdb|\.png$/,r=>r.fulfill({status:404,body:''}));
}
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:390,height:900}}); await mock(ctx);
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 const go=async(u)=>{await p.goto(BASE+u); await p.waitForTimeout(450)};
 await go('/'); await p.evaluate(()=>localStorage.clear());

 // 4-2 empty states
 const empties={};
 for(const u of ['/','/records','/records?view=list','/my','/stats','/awards','/venues','/settings','/records/none']){ await go(u); empties[u]=await p.evaluate(()=>document.body.innerText.length>20); }
 ok('4-2-1','기록 0건 모든 화면 표시(빈 상태)',Object.values(empties).every(Boolean)&&errs.length===0, JSON.stringify(empties));
 await go('/records/none'); ok('4-2-2','없는 기록 주소 직접 입력 시 안내',/찾을 수 없|없어요/.test(await p.innerText('main')));

 // 4-1 FR-01~03 API list
 await go('/matches'); await p.waitForTimeout(500);
 const tabs=await p.locator('.match-competition-tab').count();
 const cards=await p.locator('.match-fixture-list button, .match-fixture-list a').count();
 ok('4-1-1','대회 탭 8개·라운드 경기 목록',tabs===8&&cards>=3,`탭 ${tabs}, 카드 ${cards}`);
 const listText=await p.innerText('.match-fixture-list');
 ok('4-2-3','새벽 경기 한국시간 변환(19:30Z→다음날 04:30)',/04:30/.test(listText)&&/12\.07|12월 7일|07/.test(listText));
 await p.fill('input[aria-label="팀 이름 검색"]','토트넘'); await p.waitForTimeout(200);
 ok('4-1-2','팀 이름 검색(한글)',await p.locator('.match-fixture-list button, .match-fixture-list a').count()===1);
 await p.fill('input[aria-label="팀 이름 검색"]','');
 await p.locator('.match-competition-tab',{hasText:'챔피언스'}).click(); await p.waitForTimeout(200);
 ok('4-1-3','컵대회 탭은 직접 입력 안내',/직접 입력/.test(await p.innerText('.match-fixture-list')));
 await p.locator('.match-competition-tab').first().click(); await p.waitForTimeout(400);
 await p.locator('.match-fixture-list button, .match-fixture-list a').first().click(); await p.waitForTimeout(500);
 ok('4-1-4','경기 선택 → 기록 작성 화면',p.url().includes('/records/new'));

 // FR-05 validation
 await p.click('.record-form-submit'); await p.waitForTimeout(300);
 const errCount=await p.locator('.record-form-error').count();
 ok('4-1-5','필수 항목 비우고 저장 → 안내',errCount>=3&&await p.locator('.record-form-validation-summary').count()===1,`오류 ${errCount}개`);
 await p.click('button:text-is("집관")'); await p.fill('input[placeholder^="오늘 경기를"]','    '); await p.click('button[aria-label="별점 4점"]');
 await p.click('.record-form-submit'); await p.waitForTimeout(300);
 ok('4-2-4','공백만 있는 제목 거부',p.url().includes('/records/new')&&await p.locator('.record-form-error').count()>=1);
 await p.fill('input[placeholder^="오늘 경기를"]','가'.repeat(60));
 const tlen=(await p.inputValue('input[placeholder^="오늘 경기를"]')).length;
 ok('4-2-5','긴 제목 30자 제한',tlen<=30,`${tlen}자`);
 await p.fill('textarea','나'.repeat(1200)); const clen=(await p.inputValue('textarea')).length;
 ok('4-2-6','긴 내용 1000자 제한',clen<=1000,`${clen}자`);
 await p.fill('input[placeholder^="오늘 경기를"]','새벽 역전승');
 const autoTags=await p.locator('.record-keyword-chip--auto').allInnerTexts();
 await p.click('.record-form-submit'); await p.waitForTimeout(800);
 ok('4-1-6','저장 → 상세 이동',/\/records\/[0-9a-f-]{10,}/.test(p.url()));
 ok('4-1-7','새벽 집관 자동 태그',autoTags.some(t=>t.includes('새벽 집관'))&&/새벽 집관/.test(await p.innerText('main')),autoTags.join('/'));
 const detailUrl=p.url();
 await go('/'); const prog1=await p.innerText('.home-page');
 ok('4-1-8','저장 후 진행도 1R 반영',/1\s*\/\s*38|1R|3%/.test(prog1));
 // duplicate warning
 await go('/matches'); await p.waitForTimeout(400);
 await p.locator('.match-fixture-list button, .match-fixture-list a').first().click(); await p.waitForTimeout(400);
 await p.click('button:text-is("집관")'); await p.fill('input[placeholder^="오늘 경기를"]','두번째'); await p.click('button[aria-label="별점 3점"]');
 await p.click('.record-form-submit'); await p.waitForTimeout(400);
 ok('4-1-9','같은 경기 중복 저장 경고',await p.locator('[role=dialog]').count()>0);
 await p.keyboard.press('Escape'); await p.waitForTimeout(200);
 // edit
 await p.goto(detailUrl); await p.waitForTimeout(400);
 await p.click('button:text-is("수정")'); await p.waitForTimeout(400);
 await p.fill('input[placeholder^="오늘 경기를"]','수정한 제목'); await p.click('.record-form-submit'); await p.waitForTimeout(700);
 ok('4-1-10','수정 저장',/수정한 제목/.test(await p.innerText('main')));
 // back / refresh
 await p.reload(); await p.waitForTimeout(400); ok('4-2-7','상세 화면 새로고침',/수정한 제목/.test(await p.innerText('main')));
 await go('/records?view=list'); await p.goBack(); await p.waitForTimeout(400);
 ok('4-2-8','뒤로 가기',/수정한 제목/.test(await p.innerText('main')));

 // manual input exceptions
 await go('/matches/manual'); await p.waitForTimeout(300);
 const inputs=p.locator('input');
 await inputs.nth(0).fill('2026-12-07');
 await p.fill('input[placeholder="홈팀 이름"]','토트넘'); await p.fill('input[placeholder="원정팀 이름"]','토트넘');
 await inputs.nth(4).fill('-1'); await inputs.nth(5).fill('1.5');
 await p.click('text=이 경기로 기록하기'); await p.waitForTimeout(300);
 const mtext=await p.innerText('main');
 ok('4-2-9','같은 팀·음수·소수 스코어 거부',/같아요/.test(mtext)&&(/0 이상의 정수/.test(mtext)||(await inputs.nth(4).inputValue())!=='-1')&&p.url().includes('manual'));
 await p.fill('input[placeholder="원정팀 이름"]','풀럼'); await inputs.nth(4).fill('2'); await inputs.nth(5).fill('1');
 const cs=p.locator('select'); if(await cs.count()) {/* competition may be preselected */}
 await p.click('text=이 경기로 기록하기'); await p.waitForTimeout(500);
 ok('4-1-11','직접 입력 → 기록 작성',p.url().includes('/records/new'),p.url());
 await p.click('button:text-is("단관·펍")'); await p.waitForTimeout(150);
 const venueSel=p.locator('select').last(); try{ await venueSel.selectOption({index:1}); }catch{}
 await p.fill('input[placeholder^="오늘 경기를"]','펍에서 단관'); await p.click('button[aria-label="별점 5점"]');
 await p.click('.record-form-submit'); await p.waitForTimeout(800);
 ok('4-1-12','직접 입력 경기 단관 저장',/펍에서 단관/.test(await p.innerText('main')));

 // FR-06~07
 await go('/records?view=list'); const tcount=await p.locator('.ticket-card').count();
 ok('4-1-13','티켓 목록',tcount===2,`${tcount}장`);
 await p.locator('.records-chip',{hasText:'🍻 단관'}).click(); await p.waitForTimeout(200);
 ok('4-1-14','관람 유형 필터',await p.locator('.ticket-card').count()===1);
 await p.locator('.records-chip--small',{hasText:/^전체$/}).click(); await p.locator('.records-chip',{hasText:'새벽'}).click(); await p.waitForTimeout(200);
 const dawnN=await p.locator('.ticket-card').count();
 await go('/records'); ok('4-1-15','캘린더 표시',await p.locator('.calendar-record, [class*=calendar] [class*=chip], [class*=calendar-day] span').count()>0);
 ok('4-1-16','새벽 필터',dawnN>=1,`${dawnN}장`);

 // FR-08 delete → progress
 await p.goto(detailUrl); await p.waitForTimeout(400);
 await p.click('.record-detail-delete-button'); await p.waitForTimeout(200);
 await p.locator('[role=dialog] button',{hasText:'삭제'}).last().click(); await p.waitForTimeout(600);
 await go('/'); const prog2=await p.innerText('.home-page');
 ok('4-1-17','삭제 후 진행도 갱신',/0\s*\/\s*38|0%|0R/.test(prog2));

 // FR-09~11 venues
 await go('/venues'); const vAll=await p.locator('.venue-card').count();
 await p.locator('.venue-chip',{hasText:'마포'}).first().click(); await p.waitForTimeout(150); const vM=await p.locator('.venue-card').count();
 await p.locator('.venue-chip',{hasText:'해외축구'}).first().click(); await p.waitForTimeout(150); const vMS=await p.locator('.venue-card').count();
 ok('4-1-18','가게 목록·지역/종목 필터 조합',vAll===17&&vM<vAll&&vMS<=vM,`${vAll}→${vM}→${vMS}`);
 await go('/venues');
 const links=await p.$$eval('a[href^="http"]',as=>as.map(a=>({h:a.href,t:a.target,r:a.rel})));
 ok('4-1-19','외부 링크 새 탭 + rel=noopener',links.length>0&&links.every(l=>l.t==='_blank'&&/noopener/.test(l.r)),`${links.length}개`);

 // Should/Could quick
 await go('/stats'); ok('4-1-20','통계 화면',/본 경기/.test(await p.innerText('main')));
 await go('/awards'); ok('4-1-21','이주의·이달의 선수 화면',await p.locator('.notebook-tab').count()===2);

 // API exceptions
 for(const [mode,re,id,name] of [['offline',/인터넷 연결/,'4-2-10','API 오프라인'],['empty',/아직 없어요|정보가 없|불러오지/,'4-2-11','API 빈 응답'],['broken',/불러오지|다시/,'4-2-12','API 잘못된 응답'],['slow',/늦어지고/,'4-2-13','API 느린 응답(8초 시간 초과)']]){
   apiMode=mode; await p.evaluate(()=>{for(const k of Object.keys(localStorage)) if(/cache|fixture/i.test(k)) localStorage.removeItem(k)});
   await go('/matches'); await p.locator('.match-round-arrow').first().click(); await p.waitForTimeout(mode==='slow'?9500:900);
   const t=await p.innerText('.match-fixture-list'); ok(id,name,re.test(t),t.replace(/\s+/g,' ').slice(0,60));
 }
 apiMode='partial'; await p.evaluate(()=>{for(const k of Object.keys(localStorage)) if(/cache|fixture/i.test(k)) localStorage.removeItem(k)});
 await go('/matches'); await p.locator('.match-round-arrow').last().click(); await p.waitForTimeout(800);
 const pc=await p.locator('.match-fixture-list button, .match-fixture-list a').count();
 ok('4-2-14','일부 필드 빠진 경기는 건너뜀·미시작은 VS',pc===2&&/VS/.test(await p.innerText('.match-fixture-list')),`${pc}개`);
 apiMode='ok';

 // storage exceptions
 await p.evaluate(()=>localStorage.setItem('matchday:data','{broken json'));
 await go('/'); ok('4-2-15','잘못된 JSON 저장값에도 화면 표시',errs.length===0&&(await p.innerText('body')).length>20, errs.slice(-1).join());
 await p.evaluate(()=>localStorage.clear()); await go('/records'); ok('4-2-16','데이터 삭제 후 접속',(await p.innerText('body')).length>20);
 await p.addInitScript(()=>{const o=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(k==='matchday:data'&&window.__full) throw new DOMException('full','QuotaExceededError'); return o.call(this,k,v)}});
 await go('/matches'); await p.waitForTimeout(300); await p.locator('.match-fixture-list button, .match-fixture-list a').first().click(); await p.waitForTimeout(400);
 await p.click('button:text-is("집관")'); await p.fill('input[placeholder^="오늘 경기를"]','용량초과'); await p.click('button[aria-label="별점 4점"]');
 await p.evaluate(()=>window.__full=true); await p.click('.record-form-submit'); await p.waitForTimeout(500);
 ok('4-2-17','저장 공간 초과 시 안내 + 입력 유지',await p.locator('.record-form-save-error').count()===1&&(await p.inputValue('input[placeholder^="오늘 경기를"]'))==='용량초과');

 // direct subroutes
 const sub=[]; for(const u of ['/records','/venues','/my','/stats','/awards','/settings/team','/zzz']){ const r=await p.goto(BASE+u); sub.push(r.status()); }
 ok('4-2-18','하위 주소 직접 입력·새로고침',sub.every(s=>s===200),sub.join(','));
 ok('4-0','페이지 오류(콘솔 예외) 없음',errs.length===0,errs.join(' | ').slice(0,200));
 require('fs').writeFileSync('/tmp/qa/results.json',JSON.stringify(results,null,1));
 await b.close();
})();

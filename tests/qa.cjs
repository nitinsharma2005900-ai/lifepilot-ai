const {readyRoute}=require('./ready.cjs');
/* Browser integration checks. Requires Playwright, used for QA only. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.tmpdir(), 'lifepilot-qa/node_modules/playwright'));
const base = process.argv[2] || 'http://127.0.0.1:4173';
const results = [], errors = [];
const record = (name, detail) => { results.push({name, detail}); console.log('PASS',name,detail||''); };
(async () => {
  const browser = await chromium.launch({headless:true,args:process.env.QA_SOFTWARE_GL?['--use-angle=swiftshader']:[], executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const context = await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
  const page = await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/fonts.googleapis|net::ERR/.test(m.text()))errors.push(m.text());});
  const click=async (action,extra='')=>{await page.locator(`[data-action="${action}"]${extra}:visible`).first().click();await readyRoute(page);};
  const go = async name=>{await page.goto(base+'/#'+name);await page.locator('#page').waitFor();await readyRoute(page);};
  const state = ()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lifepilot-v1')));
  const setRange = (id,value)=>page.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},String(value));
  const checkDownload = async (action,name)=>{const pending=page.waitForEvent('download');await click(action);const dl=await pending;assert.ok(dl.suggestedFilename().includes(name));const dest=path.join('test-results',dl.suggestedFilename());await dl.saveAs(dest);return fs.readFileSync(dest,'utf8');};
  fs.mkdirSync('test-results',{recursive:true});
  try {
    await page.goto(base); await page.locator('[data-action="enter"]').waitFor();
    assert.match(await page.title(),/Design Your Future/);
    await page.screenshot({path:'test-results/landing.png',fullPage:true});
    await click('enter'); await readyRoute(page);await page.locator('h1').waitFor();
    assert.match(await page.locator('h1').textContent(),/Alex/);
    assert.equal((await state()).demo,true);
    record('Landing → labeled demo workspace');

    await go('simulator');await setRange('sim-hours',0);
    const baseline=Number((await page.locator('.big-number').innerText()).replace(/[^0-9]/g,''));
    assert.equal(baseline,52);
    await setRange('sim-hours',4);
    const score4=Number((await page.locator('.big-number').innerText()).replace(/[^0-9]/g,''));assert.ok(score4>baseline);
    await click('sim-days','[data-days="30"]');const s30=Number((await page.locator('.big-number').innerText()).replace(/[^0-9]/g,''));
    await click('sim-days','[data-days="180"]');const s180=Number((await page.locator('.big-number').innerText()).replace(/[^0-9]/g,''));assert.ok(s180>s30&&s180<=100);
    await click('save-scenario');await setRange('sim-consistency',30);assert.match(await page.locator('#sim-results').innerText(),/Pinned:/);
    await click('clear-scenario');await page.selectOption('#sim-focus','people');await page.selectOption('#sim-role','data');
    assert.equal((await state()).profile.role,'data');
    const report=await checkDownload('export-sim','estimate');assert.match(report,/ILLUSTRATIVE ESTIMATE/);assert.match(report,/Data & AI/);
    await page.selectOption('#sim-role','frontend');await setRange('sim-hours',2);await setRange('sim-consistency',80);await click('sim-days','[data-days="90"]');await page.selectOption('#sim-focus','balanced');
    await page.screenshot({path:'test-results/simulator.png',fullPage:true});
    record('Simulator calculations, horizons, consistency, focus, role, comparison & export',`${baseline}% zero-hours; ${s30}% day 30; ${s180}% day 180 at 4h/day`);

    await go('universe');await click('skill','[data-id="react"]');assert.equal(await page.locator('[data-action="focus-skill"]').isDisabled(),true);
    await click('skill','[data-id="js"]');await click('update-skill');await setRange('skill-range',60);await page.locator('#skill-form button[type="submit"]').click();
    await click('skill','[data-id="react"]');assert.equal(await page.locator('[data-action="focus-skill"]').isDisabled(),false);
    await click('universe-filter','[data-group="Data"]');assert.equal(await page.locator('.skill-node:not(.dim)').count(),3);
    await click('universe-view','[data-view="list"]');assert.equal(await page.locator('.skill-tile').count(),3);
    await click('universe-filter','[data-group="All"]');await click('universe-view','[data-view="map"]');
    await page.locator('.skill-node[data-id="html"]').focus();await page.keyboard.press('Enter');assert.match(await page.locator('#skill-detail h2').innerText(),/HTML/);
    await page.screenshot({path:'test-results/universe.png',fullPage:true});
    record('Skill Universe nodes, keyboard input, prerequisites, reflection, filters & list');

    await click('focus-skill');await page.locator('#focus-clock').waitFor();await click('focus-toggle');await page.waitForTimeout(1100);await click('focus-toggle');
    assert.equal((await state()).focus.running,false);const remaining=(await state()).focus.remaining;assert.ok(remaining<1500&&remaining>=1490);await page.reload();assert.equal((await state()).focus.remaining,remaining);
    await click('focus-reset');await page.clock.install();await page.reload();await click('focus-toggle');await page.clock.fastForward(1501000);await page.waitForTimeout(50);
    assert.equal((await state()).events.filter(e=>e.kind==='Focus session').length,1);assert.equal((await state()).focus.running,false);
    if(await page.locator('#modal').evaluate(e=>e.open))await click('modal-close');
    await page.clock.resume();
    await click('new-task');await page.fill('#task-title','Build accessible navigation');await page.fill('#task-minutes','30');await page.locator('#task-form button[type="submit"]').click();
    const task=(await state()).tasks.find(t=>t.title==='Build accessible navigation');assert.ok(task);await click('toggle-task',`[data-id="${task.id}"]`);
    const xp1=(await state()).events.reduce((n,e)=>n+e.xp,0);await click('toggle-task',`[data-id="${task.id}"]`);await click('toggle-task',`[data-id="${task.id}"]`);assert.equal((await state()).events.reduce((n,e)=>n+e.xp,0),xp1);
    await click('smart-plan');let taskCount=(await state()).tasks.length;await click('smart-plan');assert.equal((await state()).tasks.length,taskCount);
    await click('planner-filter','[data-filter="Completed"]');assert.match(await page.locator('#task-list').innerText(),/Build accessible navigation/);
    await click('delete-task',`[data-id="${task.id}"]`);assert.ok(!(await state()).tasks.find(t=>t.id===task.id));
    record('Focus start/pause/reset/reload/completion; task CRUD, smart plan, filters & XP deduplication');

    await go('dna');await click('assessment');for(let i=0;i<5;i++)await page.locator(`input[name="trait-${i}"][value="${[5,2,4,5,3][i]}"]`).check();
    await page.locator('#assessment-form button[type="submit"]').click();assert.equal((await state()).assessed,true);assert.deepEqual((await state()).traits,[5,2,4,5,3]);
    const roleButtons=page.locator('[data-action="choose-role"]');assert.equal(await roleButtons.count(),4);await click('choose-role','[data-role="data"]');await page.locator('.roadmap-phase').first().waitFor();
    await click('plan-skill');await click('plan-capstone');const tc=(await state()).tasks.length;await click('plan-capstone');assert.equal((await state()).tasks.length,tc);await click('refresh-roadmap');
    record('Career DNA assessment, four ranked recommendations & personalized roadmap planning');

    await go('studio');await page.selectOption('#quiz-topic','DSA');await click('quiz-start');
    for(const a of [1,1,1,2]){await click('quiz-answer',`[data-answer="${a}"]`);await click('quiz-next');}
    assert.match(await page.locator('.score-ring').innerText(),/100/);assert.equal((await state()).attempts.at(-1).right,4);
    await click('quiz-restart');await page.selectOption('#quiz-topic','Python');await page.selectOption('#quiz-format','timed');await click('quiz-start');await page.clock.fastForward(61000);assert.match(await page.locator('.feedback').innerText(),/Time is up/);
    await click('quiz-next');await click('quiz-answer','[data-answer="1"]');await click('quiz-next');assert.equal((await state()).attempts.at(-1).right,1);
    await click('studio-tab','[data-tab="hr"]');await page.fill('#hr-answer','During a team project, my task was to improve a slow interface. I built a smaller component, tested accessibility, and reduced loading time by 25%. The result helped our users and I learned to measure before optimizing.');await click('hr-review');assert.match(await page.locator('.feedback').innerText(),/All four structure cues/);
    await page.evaluate(()=>{window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined;});await click('voice');assert.match(await page.locator('#voice-status').innerText(),/unavailable/);await click('hr-next');assert.equal((await state()).hrIndex,1);
    record('Technical practice, scored sessions, timed expiry, HR rubric & unavailable-voice text fallback');

    await click('studio-tab','[data-tab="dsa"]');
    const solutions=[`function solve(nums,target){const m=new Map();for(let i=0;i<nums.length;i++){if(m.has(target-nums[i]))return [m.get(target-nums[i]),i];m.set(nums[i],i);}return [];}`,`function solve(text){let s=[];const p={')':'(',']':'[','}':'{'};for(const c of text){if('([{'.includes(c))s.push(c);else if(s.pop()!==p[c])return false;}return !s.length;}`,`function solve(nums){let v=nums[0],b=v;for(let i=1;i<nums.length;i++){v=Math.max(nums[i],v+nums[i]);b=Math.max(b,v);}return b;}`];
    for(let i=0;i<3;i++){await page.selectOption('#challenge-select',String(i));await page.fill('#code-editor',solutions[i]);await click('run-code');await page.locator('#code-results .notice').filter({hasText:/test cases passed/}).waitFor();const txt=await page.locator('#code-results .notice').innerText();assert.match(txt,new RegExp(`${i===1?5:4} / ${i===1?5:4}`));}
    await page.fill('#code-editor','function solve(){ while(true){} }');await click('run-code');await page.locator('#code-results .feedback').waitFor();assert.match(await page.locator('#code-results').innerText(),/Time limit/);
    await page.fill('#code-editor','function solve( {');await click('run-code');await page.locator('#code-results .feedback').waitFor();assert.ok((await page.locator('#code-results').innerText()).length>5);await click('reset-code');
    record('All 3 executable DSA challenges, 13 cases, infinite-loop termination & syntax error handling');

    await go('resume');await click('resume-sample');await page.locator('#resume-form button[type="submit"]').click();assert.match(await page.locator('#resume-result').innerText(),/typescript/i);assert.match(await page.locator('#resume-result').innerText(),/75%/);
    const rr=await checkDownload('resume-export','resume-report');assert.match(rr,/not an ATS score/);
    await page.setInputFiles('#resume-file',{name:'resume.txt',mimeType:'text/plain',buffer:Buffer.from('Built Python and SQL data analysis projects with testing.')});await click('resume-import-apply');assert.match(await page.locator('#resume-text').inputValue(),/Python/);
    await page.fill('#resume-jd','An unusual role involving pottery and clay.');await page.locator('#resume-form button[type="submit"]').click();assert.match(await page.locator('#resume-result').innerText(),/N\/A/);
    await page.fill('#resume-text','JavaScript');await page.fill('#resume-jd','JavaScript JavaScript JavaScript SQL');await page.locator('#resume-form button[type="submit"]').click();assert.match(await page.locator('#resume-result .score-ring').innerText(),/50/);
    record('Resume sample, matching, missing keywords, deduplication, unrecognized vocabulary, .txt import & report download');

    await go('portfolio');await page.fill('#pf-headline','Thoughtful software, made accessible.');await page.fill('#pf-bio','I build interfaces with clarity and care.');await page.fill('#pf-email','alex@example.com');await page.fill('#pf-link','https://github.com/example');
    await click('new-project');await page.fill('#project-name','Access Atlas');await page.fill('#project-description','Built and tested an accessible resource library with 12 users.');await page.fill('#project-url','https://example.com/project');await page.locator('#project-form button[type="submit"]').click();assert.match(await page.locator('#portfolio-preview').innerText(),/Access Atlas/);
    await click('edit-project');await page.fill('#project-description','Built with semantic HTML and tested with 12 users.');await page.locator('#project-form button[type="submit"]').click();
    const html=await checkDownload('portfolio-export','portfolio.html');assert.match(html,/Access Atlas/);assert.match(html,/<!doctype html>/i);assert.doesNotMatch(html,/<script/i);
    await page.fill('#pf-headline','<img src=x onerror=alert(1)>');assert.equal(await page.locator('#portfolio-preview img').count(),0);await page.fill('#pf-headline','Thoughtful software, made accessible.');
    await page.reload();assert.match(await page.locator('#pf-bio').inputValue(),/clarity and care/);
    record('Portfolio edit, project CRUD, live preview, export, persistence & HTML injection escaping');

    await go('analytics');assert.equal(await page.locator('.heat-cell').count(),56);assert.ok((await page.locator('.achievement:not(.locked)').count())>=4);assert.equal(await page.locator('.data-table tbody tr').count(),2);await checkDownload('export-activity','activity');
    await page.keyboard.press('Control+k');await page.fill('#command-input','SQL');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await page.locator('#skill-detail h2').waitFor();assert.match(await page.locator('#skill-detail h2').innerText(),/SQL/);
    await click('assistant');await click('assistant-suggest','[data-text="Explain my projection"]');assert.match(await page.locator('.message').last().innerText(),/illustrative estimate/);await page.fill('#assistant-input','What should I learn next?');await page.locator('#assistant-form button[type=submit]').click();assert.match(await page.locator('.message').last().innerText(),/highest-impact skill/);await page.locator('#assistant [data-action="assistant"]').click();
    await click('theme');assert.equal(await page.locator('html').getAttribute('data-theme'),'light');await page.reload();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');await click('theme');
    record('Analytics heatmap, earned achievements, session history, CSV, command keyboard navigation, contextual assistant & theme persistence');

    await go('settings');const backup=await checkDownload('backup','backup');const oldState=JSON.parse(backup);assert.equal(oldState.version,1);
    await page.setInputFiles('#backup-file',{name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{bad')});await page.locator('#toasts').getByText(/Could not import/).waitFor();assert.match(await page.locator('#toasts').innerText(),/Could not import/);
    await page.setInputFiles('#backup-file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(backup)});await click('confirm-import');assert.equal((await state()).profile.role,oldState.profile.role);
    await click('clear-resume');await click('confirm-clear-resume');assert.equal((await state()).resume.text,'');
    record('JSON backup export, restore confirmation, invalid import rejection & resume clearing');

    const names=['welcome','overview','twin','simulator','universe','dna','roadmap','planner','studio','resume','portfolio','analytics','settings'];
    for(const [label,width,height] of [['mobile',390,844],['small-mobile',320,740],['tablet',768,1024],['desktop',1440,1000]]){
      await page.setViewportSize({width,height});for(const name of names){await go(name);const dims=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));assert.ok(dims.scroll<=dims.inner+1,`${label}/${name} overflows: ${JSON.stringify(dims)}`);assert.ok((await page.locator('#page').innerText()).length>80);}
      if(label==='mobile'){await go('overview');await click('nav-toggle');await page.locator('.sidebar a[href="#universe"]').click();await page.locator('#skill-detail').waitFor();assert.equal(await page.locator('body').evaluate(e=>e.classList.contains('nav-open')),false);await page.screenshot({path:'test-results/mobile-universe.png',fullPage:true});}
    }
    record('All 13 pages at 320, 390, 768 & 1440px; no horizontal overflow; mobile drawer navigation');

    await go('settings');await click('reset');await click('confirm-reset');assert.equal((await state()).tasks.length,0);assert.equal((await state()).demo,false);
    await click('onboard');await page.fill('#ob-name','Taylor');await page.selectOption('#ob-role','product');await page.fill('#ob-goal','Design a thoughtful product case study');await page.locator('#onboard-form button[type="submit"]').click();await page.selectOption('#ob-hours','1.5');await page.selectOption('#ob-start','clean');await page.locator('#onboard-form button[type="submit"]').click();await readyRoute(page);await page.locator('h1').waitFor();
    assert.match(await page.locator('h1').innerText(),/Taylor/);assert.equal((await state()).profile.role,'product');assert.equal((await state()).demo,false);assert.equal(Object.values((await state()).skills).reduce((a,b)=>a+b,0),0);await page.reload();assert.match(await page.locator('h1').innerText(),/Taylor/);
    record('Reset, complete 2-step personalized onboarding, clean data & reload persistence');
    assert.deepEqual(errors,[]);record('No JavaScript page errors or application console errors');
    fs.writeFileSync('test-results/results.json',JSON.stringify({base,passed:results.length,results,errors},null,2));
  } catch(e) {await page.screenshot({path:'test-results/failure.png',fullPage:true});console.error(e);console.log('ERRORS',errors);process.exitCode=1;}
  finally {await browser.close();}
})();

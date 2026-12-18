const {readyRoute}=require('./ready.cjs');
/* Release metadata, local dependencies, navigation and full question-bank checks. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||path.join(os.tmpdir(),'lifepilot-qa/node_modules/playwright'));
const base=(process.argv[2]||'http://127.0.0.1:4173').replace(/\/$/,''),publicUrl='https://lifepilot-ai-studio.embarko.app/';
const results=[],errors=[];let browser;
const record=(name,detail)=>{results.push({name,detail});console.log('PASS',name,detail||'');};
(async()=>{
  browser=await chromium.launch({headless:true,args:process.env.QA_SOFTWARE_GL?['--use-angle=swiftshader']:[],executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
  // Prove that core features render and work with outside origins blocked.
  const blocked=[];await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===new URL(base).origin||['data:','blob:'].includes(url.protocol))return route.continue();blocked.push(url.origin);return route.abort();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  const click=async (action,extra='')=>{await page.locator(`[data-action="${action}"]${extra}:visible`).first().click();await readyRoute(page);};
  const navigate=async route=>{await page.goto(base+'/#'+route);await page.locator('#page').waitFor();await readyRoute(page);};
  await page.goto(base);await page.locator('[data-action="enter"]').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),publicUrl);
  assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'),publicUrl);
  assert.equal(await page.locator('meta[name="twitter:card"]').getAttribute('content'),'summary_large_image');
  const image=await page.locator('meta[property="og:image"]').getAttribute('content');assert.equal(image,publicUrl+'assets/social-preview.png');
  assert.ok((await page.locator('meta[property="og:image:alt"]').getAttribute('content')).length>20);
  const schema=JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());assert.equal(schema['@type'],'WebApplication');assert.equal(schema.url,publicUrl);assert.equal(schema.aggregateRating,undefined);
  for(const entry of ['/index.html','/CareerForge.html']){const response=await context.request.get(base+entry);assert.equal(response.status(),200);assert.match(await response.text(),/og:image/);}
  const robots=await context.request.get(base+'/robots.txt');assert.equal(robots.status(),200);assert.match(await robots.text(),/Sitemap: https:\/\/lifepilot-ai-studio.embarko.app\/sitemap.xml/);
  const sitemap=await context.request.get(base+'/sitemap.xml');assert.equal(sitemap.status(),200);assert.equal(await page.evaluate(xml=>new DOMParser().parseFromString(xml,'application/xml').querySelectorAll('parsererror').length,await sitemap.text()),0);
  record('SEO: canonical URL, English metadata, Open Graph/Twitter cards, structured data, both entry points, robots & sitemap');

  const social=await context.request.get(base+'/assets/social-preview.png'),touch=await context.request.get(base+'/assets/apple-touch-icon.png'),ico=await context.request.get(base+'/favicon.ico');
  for(const response of [social,touch,ico])assert.equal(response.status(),200);
  const png=await social.body(),apple=await touch.body(),icon=await ico.body();assert.equal(png.toString('ascii',1,4),'PNG');assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),630);assert.equal(apple.readUInt32BE(16),180);assert.equal(icon.readUInt16LE(2),1);assert.equal(icon.readUInt16LE(4),2);
  assert.ok(png.length<350000); // Photographic sharing preview budget; not loaded by the homepage.
 record('Social preview and favicon assets decode correctly',`1200×630 preview: ${png.length} bytes; 180px touch icon; 32/48px ICO`);

  await page.evaluate(()=>document.fonts.ready);const fonts=await page.evaluate(()=>[...document.fonts].map(f=>({family:f.family,status:f.status})));
  assert.ok(fonts.some(f=>f.family==='DM Sans'&&f.status==='loaded'));assert.ok(fonts.some(f=>f.family==='Manrope'&&f.status==='loaded'));
  assert.equal(await page.locator('link[href*="fonts.googleapis"],link[href*="fonts.gstatic"]').count(),0);
  for(const name of ['dm-sans-latin.woff2','manrope-latin.woff2']){const r=await context.request.get(base+'/assets/fonts/'+name);assert.equal(r.status(),200);assert.equal((await r.body()).toString('ascii',0,4),'wOF2');}
  record('Local variable fonts load with outside origins blocked',fonts);

  await click('enter');await navigate('resume');await page.fill('#resume-text','A focused professional profile.');await page.fill('#resume-jd','A pottery role involving clay and ceramics.');await page.locator('#resume-form button[type="submit"]').click();assert.match(await page.locator('#resume-result').innerText(),/N\/A/);
  await page.getByRole('button',{name:'Open Pilot assistant',exact:true}).click();await page.fill('#assistant-input','Review my resume');await page.locator('#assistant-form button[type=submit]').click();assert.match(await page.locator('.message').last().innerText(),/no recognized keywords/);assert.doesNotMatch(await page.locator('.message').last().innerText(),/%/);
  await page.fill('#assistant-input','Explain the details');await page.locator('#assistant-form button[type=submit]').click();assert.match(await page.locator('.message').last().innerText(),/I can help/);await page.keyboard.press('Escape');
  await click('theme');assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'),'#f4f1eb');await page.reload();assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'),'#f4f1eb');await click('theme');assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'),'#111113');
  record('Assistant handles unscorable resumes honestly, avoids substring intent collisions, and browser theme colour persists');

  await navigate('studio');const keys={'All topics':[1,1,1,2,1],DSA:[1,1,1,2],JavaScript:[1,2,0],SQL:[1,2,0],APIs:[1,1],Python:[3,1],Systems:[1,1]};
  for(const [topic,answers]of Object.entries(keys)){await page.selectOption('#quiz-topic',topic);await click('quiz-start');for(const answer of answers){await click('quiz-answer',`[data-answer="${answer}"]`);await click('quiz-next');}assert.equal(await page.locator('.score-ring').innerText(),'100%');await click('quiz-restart');}
  await page.selectOption('#quiz-topic','DSA');await click('quiz-start');for(const answer of keys.DSA){await click('quiz-answer',`[data-answer="${(answer+1)%4}"]`);await click('quiz-next');}assert.equal(await page.locator('.score-ring').innerText(),'0%');
  record('All 16 foundation questions and All Topics format match independent answer keys; all-wrong session scores 0%', '8 sessions · 25 answer checks');

  for(const route of ['overview','simulator','universe','dna','roadmap','planner','studio','resume','portfolio','analytics','settings']){const link=page.locator(`.sidebar a[href="#${route}"]`),label=(await link.innerText()).trim();await link.click();await page.locator('.breadcrumbs b').filter({hasText:label}).waitFor();assert.ok((await page.locator('#page').innerText()).length>80);}
  await page.locator('.brand').click();await page.locator('h1').filter({hasText:'Become'}).waitFor();await page.locator('.public-header a[href="#twin"]:visible').click();await readyRoute(page);await page.locator('.sidebar a[href="#simulator"]').click();await page.locator('#sim-focus').waitFor();for(const value of ['technical','people','balanced']){await page.selectOption('#sim-focus',value);assert.ok(Number((await page.locator('.big-number').innerText()).replace(/[^0-9]/g,''))<=100);}
  await page.locator('.sidebar a[href="#universe"]').click();await page.locator('.universe-svg').waitFor();for(const [group,count] of [['Foundation',3],['Build',4],['Data',3],['People',2],['All',12]]){await click('universe-filter',`[data-group="${group}"]`);assert.equal(await page.locator('.skill-node:not(.dim)').count(),count);}
  for(const id of ['logic','html','js','react','python','sql','api','dsa','design','communication','ml','systems']){await click('skill',`[data-id="${id}"]`);assert.equal(await page.locator('.skill-node.selected').getAttribute('data-id'),id);}
  assert.deepEqual(errors,[]);record('All navigation links, simulator emphases, skill filters and 12 nodes work with third-party requests blocked');
  fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/production-results.json',JSON.stringify({base,browser:browser.version(),results,errors,blockedOrigins:[...new Set(blocked)]},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>browser?.close());

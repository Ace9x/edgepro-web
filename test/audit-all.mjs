import * as PW from 'playwright'; import fs from 'fs';
const BASE = process.env.BASE || 'https://ace9x.github.io/edgepro-web/', OUT = process.env.OUT; fs.mkdirSync(OUT, { recursive: true });
const LOCAL = process.env.LOCAL_DIR;
const b = await PW.chromium.launch(); const report = [];
const leagues = (process.env.LGS || 'nba,nhl,ncaab,ncaaf,nfl,soccer,mlb,wnba').split(',');
const tabs = (process.env.TABS || 'today,scores,odds,desk,props,trends,ask,bets,ledger,record,community,tools,limits').split(',');
for (const vp of (process.env.VPS || '390x844,1366x900').split(',').map(s => { const [w, h] = s.split('x'); return { width: +w, height: +h }; })) {
  const ctx = await b.newContext({ viewport: vp, isMobile: vp.width < 500, hasTouch: vp.width < 500, deviceScaleFactor: vp.width < 500 ? 2 : 1 });
  if (LOCAL) await ctx.route(/^https:\/\/ace9x\.github\.io\/edgepro-web\//, r => { let f = new URL(r.request().url()).pathname.replace('/edgepro-web/', '') || 'index.html'; if (f.endsWith('/')) f += 'index.html'; const fp = LOCAL + '/' + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' }); const ct = { js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' }[f.split('.').pop()] || 'application/octet-stream'; return r.fulfill({ status: 200, body: fs.readFileSync(fp), contentType: ct }); });
  for (const lg of leagues) {
    await ctx.clearCookies();
    const p = await ctx.newPage(); const errs = [], bad = [];
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0, 200)));
    p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
    p.on('requestfailed', r => bad.push('FAIL ' + r.url().slice(0, 140) + ' ' + r.failure()?.errorText));
    p.on('response', r => r.status() >= 400 && bad.push(r.status() + ' ' + r.url().slice(0, 140)));
    await p.addInitScript(lg => { localStorage.setItem('ep_consent', '{"v":"2026-10-28","at":"2026-10-28T00:00:00Z"}'); localStorage.setItem('ep_whats', '"2026-12-05"'); localStorage.setItem('ep_league', JSON.stringify(lg)); localStorage.setItem('ep_league_set', '1'); }, lg);
    for (const t of tabs) {
      errs.length = 0; bad.length = 0;
      await p.goto(BASE + '#' + t, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(+process.env.WAIT || 6000);
      const info = await p.evaluate(() => { const v = document.querySelector('#view'); const tx = v?.innerText || ''; return { len: tx.length, head: tx.slice(0, 300).replace(/\s+/g, ' '), flags: (tx.match(/[^\n]*(unavailable|error|failed|couldn.t|stale|no games|offline|retry|undefined|NaN|null)[^\n]*/gi) || []).slice(0, 6), hscroll: document.documentElement.scrollWidth > innerWidth + 1 }; });
      const shot = `${OUT}/${vp.width}-${lg}-${t}.png`; if (!process.env.NOSHOT || t === 'today' || t === 'scores' || t === 'odds') await p.screenshot({ path: shot });
      report.push({ vp: vp.width, lg, t, ...info, errs: [...new Set(errs)], bad: [...new Set(bad)] });
      console.log(JSON.stringify(report.at(-1)));
    }
    await p.close();
  }
  await ctx.close();
}
fs.writeFileSync(OUT + '/report.json', JSON.stringify(report, null, 1)); await b.close();

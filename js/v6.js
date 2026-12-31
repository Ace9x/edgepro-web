// v6 (Dec 5 2026): section helper on every screen, Report a Bug (with screenshots), Polymarket board.
// Research only: no betting, no stake or bankroll features.
import * as C from './core.js';
import * as F from './feeds.js';
let X; const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = n => `<svg class="ds-ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const SB = 'https://czjwiudbasqwlwvezmaz.supabase.co', KEY = 'sb_publishable_I9N8lydmQ1h6NQD6JT-jDQ_PQkjsBAK';
const LSg = (k, d) => { try { return JSON.parse(localStorage.getItem('ep_' + k)) ?? d; } catch { return d; } }, LSs = (k, v) => { try { localStorage.setItem('ep_' + k, JSON.stringify(v)); } catch { /* full */ } };

// ---------- recent errors (attached to bug reports so they're useful) ----------
const errs = []; const note = m => { errs.push({ t: new Date().toISOString(), m: String(m).slice(0, 300) }); if (errs.length > 15) errs.shift(); };
addEventListener('error', e => note(e.message || 'error')); addEventListener('unhandledrejection', e => note('promise: ' + (e.reason?.message || e.reason)));

// ---------- section helper ----------
const HELP = {
  today: ['Today', 'The single best-graded pick in each market section (moneyline, spread, total, periods) for the sport you picked, plus a quick list of every game.', ['Grades run A (strongest) to D (pass). Only A or B shows here; "Nothing graded B or better" is a normal, honest result.', 'Each game row shows a freshness dot: green fresh, amber aging, red stale (graded rows are hidden when odds are stale).', 'Switch sport with the chips at the top. Off-season sports are marked "off".']],
  scores: ['Games', 'Live scores, start times and the posted lines for every game, refreshed every minute from ESPN with backup feeds if ESPN is slow.', ['Moneyline, spread and total come from the sportsbook ESPN shows; if ESPN has no line, a multi-book median fills in and is labeled.', 'Polymarket shows its price in cents when a matching market exists.', 'Details opens injuries and every book; Desk grade grades that game; Track lets you follow a pick for closing-line value.']],
  odds: ['Odds & +EV', 'Compares every price we can see against a no-vig "fair" probability built from several sources.', ['+EV finder lists prices that beat the fair number. Edge is shown in percentage points.', 'Polymarket board: the exact Polymarket market, its ask in cents, our probability, the edge and a PLAY / LEAN / SIT label.', 'Arbitrage scan only checks two-way markets (soccer moneylines have a draw, so they are skipped).']],
  desk: ['Research Desk', 'Every market on the slate graded by the same written rules, with the math shown.', ['Official needs B or better, two independent outside numbers and a passed injury/lineup gate.', 'Prices worse than −230 are always SIT.', 'You can add your own outside numbers to any pick; a model alone can never make a pick Official.']],
  props: ['Props', 'Player prop hit-rates from real game logs.', ['Pick a game, a player, a stat and a line to see how often the player went over in the last 5, 10 and season.', 'The roster scan checks up to 16 players at once.', 'Book prop prices load only when the daily free odds budget allows.']],
  trends: ['Trends', 'Last 5 and last 10 results per team: game totals, team totals and first period / quarter / half / inning.', ['Built from ESPN line scores of finished games.', 'Early in a season it includes last season so the sample is not tiny.']],
  ask: ['Ask', 'Plain-English stat search answered from ESPN stats, for example "Brunson points last 5".', ['Answers only come from loaded real data; if it cannot find a player it says so.']],
  bets: ['My bets (tracker)', 'A private log of picks you follow, kept on this device. Used only to measure closing-line value and results.', ['EdgePro never takes bets and never suggests amounts.', 'Picks settle automatically from final scores.']],
  ledger: ['Ledger', 'Every logged pick with its price source, closing price and CLV. Outside picks and Desk picks are kept apart, never blended.', ['Records are scored per $100 flat so they compare fairly; that is a scoring convention, not a bet size.']],
  record: ['Record', 'Your skill score: how often your tracked prices beat the closing line, plus calibration of the Desk grades.', ['Closing-line value is the main skill signal; win-loss over a small sample is mostly noise.']],
  community: ['People', 'Optional public profiles with verified, time-stamped picks graded by the server.', ['Everything works without an account.']],
  tools: ['Tools', 'Calculators and settings: no-vig fair odds, EV, odds format, data export and the glossary.', ['Nothing here places or sizes a bet.']],
  limits: ['Limits', 'Your own guard rails, counted in number of picks, never money.', ['Set a weekly cap or a daily stop; EdgePro pauses tracking when you hit it.', 'Help is always available at 1-800-GAMBLER.']],
  bug: ['Report a bug', 'Tell us what looked wrong. Screenshots help most.', ['Capture this screen grabs what EdgePro is showing; Add screenshot lets you attach one from your phone.', 'We attach the sport, screen, browser and the feed status automatically so you do not have to.', 'No account and no personal details needed.']],
};
export function helper(tab) { const h = HELP[tab]; if (!h) return ''; const seen = LSg('help_seen', {}); const first = !seen[tab];
  // Phones: keep the summary row, start collapsed so the first card is on screen. Desktop still opens on first visit.
  const narrow = typeof matchMedia === 'function' && matchMedia('(max-width:899px)').matches;
  let open = first && !narrow;
  const live = typeof document !== 'undefined' ? document.querySelector('details.helper') : null;
  if (live?.dataset.tab === tab) open = live.open; // keep a tap-open helper open across live re-renders
  if (first) { seen[tab] = 1; LSs('help_seen', seen); }
  return `<details class="helper" data-tab="${esc(tab)}"${open ? ' open' : ''}><summary>${ic('more')}<span><b>What's on this screen</b> · ${esc(h[0])}</span></summary><p>${esc(h[1])}</p><ul>${h[2].map(x => `<li>${esc(x)}</li>`).join('')}</ul>${tab === 'bug' ? '' : `<p class="small"><button class="lnk" data-t="bug">Something look wrong? Report a bug</button></p>`}</details>`; }

// ---------- Polymarket board ----------
/** PLAY / LEAN / SIT for a Polymarket ask. PLAY needs a real, confirmed edge: +3 pts or more over the ask from 2+ non-Polymarket sources at a price better than −151.
 *  −151 to −229 is lean only; −230 or worse, no outside number, or under +1 pt is SIT. */
const verdict = (pmPrice, edge, n, g) => { if (edge == null) return ['SIT', 'no outside number to compare']; if (pmPrice != null && pmPrice <= -230) return ['SIT', 'price −230 or worse'];
  if (edge < 0.01) return ['SIT', edge <= 0 ? 'no edge at this ask' : 'edge under 1 pt (noise)']; if (g.status === 'SIT') return ['SIT', 'Desk gate: SIT'];
  if (pmPrice != null && pmPrice <= -151) return ['LEAN', 'price −151 to −229: lean only']; if (edge >= 0.03 && n >= 2) return ['PLAY', `+${(edge * 100).toFixed(1)} pts confirmed by ${n} sources`];
  return ['LEAN', n < 2 ? 'only one outside source agrees' : 'edge under 3 pts']; };
export function polyRows(S) { const out = [];
  for (const e of S.events.filter(x => x.state !== 'post')) { const P = S.poly?.[e.id]; if (!P) continue;
    const ms = X.markets(e); if (!ms.some(m => m.quotes.some(q => /^Polymarket/.test(q.book))) && P.mlAsk) { const raw = (P.raw || []).find(r => r.t === 'moneyline') || {}; // no sportsbook line yet: still show the exact market and its price, graded SIT
      for (const sd of ['away', 'home']) if (P.mlAsk[sd]) out.push({ e, m: null, q: raw.q || `${e.away.name} vs. ${e.home.name}`, outcome: e[sd].full || e[sd].name, ask: P.mlAsk[sd], our: null, n: 0, edge: null, g: { grade: '—' }, v: 'SIT', why: 'no sportsbook line posted yet to compare', liq: raw.liq }); continue; }
    for (const m of ms) { const pm = m.quotes.find(q => /^Polymarket/.test(q.book) && q.exec); if (!pm) continue;
      const ours = m.src.filter(s => !/polymarket/i.test(s.name) && s.prob > 0 && s.prob < 1), our = ours.length ? ours.reduce((a, s) => a + s.prob, 0) / ours.length : null;
      const raw = (P.raw || []).find(r => (m.market === 'ml' && r.t === 'moneyline') || (m.market === 'total' && r.t === 'totals' && +r.line === m.line)) || {};
      const outcome = m.market === 'ml' ? (e[m.side].full || e[m.side].name) : m.side === 'over' ? 'Over' : 'Under';
      const edge = our == null ? null : our - pm.prob, g = X.grade(m), [v, why] = verdict(pm.price, edge, ours.length, g);
      out.push({ e, m, q: raw.q || `${e.away.full || e.away.name} vs. ${e.home.full || e.home.name}${m.market === 'total' ? ': O/U ' + m.line : ''}`, outcome, ask: pm.prob, our, n: ours.length, edge, g, v, why, liq: raw.liq }); } }
  return out.filter(r => r.ask >= 0.02 && r.ask <= 0.98).sort((a, b) => ({ PLAY: 0, LEAN: 1, SIT: 2 }[a.v] - { PLAY: 0, LEAN: 1, SIT: 2 }[b.v]) || ((b.edge ?? -1) - (a.edge ?? -1))); }
export function polyBoard(S) { if (S.league === 'soccer') return ''; const rows = polyRows(S), st = F.status.Polymarket;
  const row = r => `<div class="pm-row v-${r.v.toLowerCase()}"><div class="pm-q"><span class="small muted">${esc(r.e.away.abbr)} @ ${esc(r.e.home.abbr)}</span><b>${esc(r.q)}</b><span class="pm-o">Outcome: <b>${esc(r.outcome)}</b></span></div>
    <div class="pm-n"><span><small>Ask</small><b class="num">${Math.round(r.ask * 100)}¢</b></span><span><small>Ours</small><b class="num">${r.our == null ? '—' : (r.our * 100).toFixed(1) + '%'}</b></span><span><small>Edge</small><b class="num ${r.edge == null ? '' : r.edge > 0 ? 'mv-up' : 'mv-dn'}">${r.edge == null ? '—' : (r.edge > 0 ? '+' : '−') + Math.abs(r.edge * 100).toFixed(1) + ' pts'}</b></span><span class="pm-v" title="${esc(r.why)}">${r.v}</span></div>
    <div class="pm-why small muted">${esc(r.why)}${r.m ? ` · Desk grade ${r.g.grade} · ours = average of ${r.n} non-Polymarket source${r.n === 1 ? '' : 's'}` : ''}${r.liq ? ` · liquidity $${Math.round(r.liq).toLocaleString()}` : ''}</div></div>`;
  const body = rows.length ? `<div class="pm-list">${rows.slice(0, 8).map(row).join('')}</div>${rows.length > 8 ? `<details class="pm-more"><summary>Show all ${rows.length} Polymarket markets</summary><div class="pm-list">${rows.slice(8, 60).map(row).join('')}</div></details>` : ''}`
    : `<p class="muted small" style="margin:6px 0 0">${st?.ok === false && !st.cached ? 'Polymarket is not answering right now; retrying with the backup Polymarket feed on the next refresh.' : 'No open Polymarket game markets match this slate yet. They usually list a day or two before games.'}</p>`;
  return `<div class="card pm-board"><div class="card-h"><b>Polymarket board</b><span class="small muted">live asks vs. our %</span></div>${body}<div class="src"><span class="credit">Data: Polymarket</span>${st?.at ? ` · pulled ${F.hhmm(st.at)}` : ''}. PLAY needs +3 pts over the ask from 2+ non-Polymarket sources at a price better than −151; −151 to −229 is lean only; −230 or worse is SIT. Research labels, not advice to bet. Display only, no trading links.</div></div>`; }

// ---------- Report a bug ----------
let shots = [];
export function bugView() {
  return `<div class="card bug"><div class="card-h"><b>Report a bug</b><span class="small muted">goes straight to the EdgePro team</span></div>
  <label class="fl">What went wrong? <textarea id="bugWhat" rows="4" maxlength="2000" placeholder="Example: NFL Games tab stuck on Loading after I switched from NBA"></textarea></label>
  <label class="fl">What did you expect? <span class="muted small">(optional)</span><input id="bugExp" maxlength="1000"></label>
  <div class="shots-h"><b>Screenshots</b> <span class="muted small">up to 3</span></div>
  <div class="row bug-btns"><button class="btn" data-x6="bugcap">${ic('scores')} Capture this screen</button><label class="btn">${ic('share')} Add screenshot<input id="bugFile" type="file" accept="image/*" multiple hidden></label></div>
  <div id="bugShots" class="bug-shots">${shotsHtml()}</div>
  <label class="fl">Email if you want a reply <span class="muted small">(optional)</span><input id="bugMail" type="email" maxlength="120" autocomplete="email"></label>
  <label class="ck"><input id="bugDiag" type="checkbox" checked> Attach technical details (screen, sport, browser, feed status, recent errors — no personal data)</label>
  <div class="row"><button class="btn pri" data-x6="bugsend">Send report</button><span id="bugMsg" class="small muted" role="status"></span></div></div>`; }
const shotsHtml = () => shots.map((s, i) => `<figure><img src="${s}" alt="Screenshot ${i + 1}"><button class="icon-btn" data-x6="bugrm" data-i="${i}" aria-label="Remove screenshot ${i + 1}">${ic('x')}</button></figure>`).join('');
const paintShots = () => { const el = $('#bugShots'); if (el) el.innerHTML = shotsHtml(); };
/** downscale to ≤1080px wide JPEG so a report stays small */
async function shrink(src) { const img = new Image(); img.src = src; await img.decode(); const k = Math.min(1, 1080 / img.naturalWidth), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.min(Math.round(img.naturalHeight * k), 2400);
  c.getContext('2d').drawImage(img, 0, 0, c.width, Math.round(img.naturalHeight * k)); let q = 0.72, out = c.toDataURL('image/jpeg', q); while (out.length > 800000 && q > 0.3) { q -= 0.12; out = c.toDataURL('image/jpeg', q); } return out; }
let lastView = null, lastHtml = ''; export const remember = tab => { if (tab !== 'bug') lastView = tab; };
async function capture() { const msg = t => { const m = $('#bugMsg'); if (m) m.textContent = t; }; if (shots.length >= 3) return msg('Three screenshots max.');
  msg('Capturing…'); const back = lastView || 'today'; const html = lastHtml || X.views[back]?.(); const stage = document.createElement('div'); stage.className = 'cap-stage'; stage.style.width = Math.min(innerWidth, 820) + 'px'; stage.innerHTML = `<main>${html || ''}</main>`; document.body.append(stage);
  try { const lib = await import('https://esm.sh/html-to-image@1.11.11'); const url = await lib.toJpeg(stage, { width: stage.scrollWidth, height: Math.min(stage.scrollHeight, 2400), style: { position: 'static', left: '0', top: '0', transform: 'none' }, quality: 0.8, backgroundColor: '#000', pixelRatio: 2, cacheBust: false, skipFonts: true, imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', filter: n => n.tagName !== 'IMG' || /^data:|^blob:|^\/|ace9x\.github\.io/.test(n.src || '') });
    shots.push(await shrink(url)); paintShots(); msg(`Captured the ${back} screen.`); }
  catch (x) { msg('Could not capture automatically on this browser. Use Add screenshot instead.'); note('capture: ' + x.message); }
  finally { stage.remove(); } }
async function send() { const what = $('#bugWhat').value.trim(), m = t => ($('#bugMsg').textContent = t); if (what.length < 3) return m('Describe what went wrong first.');
  const mail = $('#bugMail').value.trim(); if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return m('That email does not look right (or leave it empty).');
  const diag = $('#bugDiag').checked ? { url: location.href.slice(0, 200), screen: lastView, sport: X.S.league, day: X.S.dayOff, vp: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, ua: navigator.userAgent.slice(0, 200), online: navigator.onLine,
    sw: (await caches?.keys?.().catch(() => []))?.join(',').slice(0, 80), events: X.S.events?.length, fetched: X.S.fetched, err: X.S.err, feeds: Object.fromEntries(Object.entries(F.status).map(([k, v]) => [k, { ok: v.ok, source: v.source, cached: v.cached, at: v.at, last: v.tried?.slice(-2).map(t => (t.ok ? 'ok ' : 'fail ') + t.source + (t.err ? ': ' + t.err : '')).join(' | ').slice(0, 300) }])), errors: errs.slice(-10) } : null;
  const btn = document.querySelector('[data-x6="bugsend"]'); btn.disabled = true; m('Sending…');
  try { const r = await fetch(`${SB}/rest/v1/ep_bug_reports`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ what, expected: $('#bugExp').value.trim() || null, contact: mail || null, tab: lastView, league: X.S.league, diag, shots }) });
    if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(b.message || 'HTTP ' + r.status); }
    shots = []; X.toast?.('Thanks — bug report sent'); $('#view').innerHTML = helper('bug') + `<div class="card"><div class="state fade-in">${ic('check')}<b>Report sent</b><p>Thanks. It went to the EdgePro team with ${diag ? 'technical details and ' : ''}your screenshots.</p><div class="actions" style="justify-content:center"><button class="btn" data-t="${lastView || 'today'}">Back to ${esc(lastView || 'today')}</button></div></div></div>`; }
  catch (x) { btn.disabled = false; m('Could not send: ' + x.message + '. Please try again in a minute.'); } }
export function init(ctx) { X = ctx;
  document.addEventListener('click', ev => { if (ev.target.closest('[data-t="bug"]') && X.S.tab !== 'bug') lastHtml = ($('#view')?.innerHTML || '').replace(/<details class="helper"[\s\S]*?<\/details>/, ''); }, true); // snapshot the screen the user was looking at, before navigating away
  document.addEventListener('click', ev => { const t = ev.target.closest('[data-x6]'); if (!t) return; const a = t.dataset.x6;
    if (a === 'bugcap') capture(); if (a === 'bugsend') send(); if (a === 'bugrm') { shots.splice(+t.dataset.i, 1); paintShots(); } });
  document.addEventListener('change', async ev => { if (ev.target.id !== 'bugFile') return; const fs = [...ev.target.files].slice(0, 3 - shots.length);
    for (const f of fs) { try { const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); shots.push(await shrink(url)); } catch (x) { note('attach: ' + x.message); } }
    ev.target.value = ''; paintShots(); }); }

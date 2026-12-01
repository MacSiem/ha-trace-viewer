// Run with TRACE_FIXTURE pointing to the archived synthetic HA storage file and
// PLAYWRIGHT_MODULE pointing to an installed Playwright module.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const details = JSON.parse(fs.readFileSync(process.env.TRACE_FIXTURE, 'utf8')).data['automation.trace_long_qa'].slice(0, 2).map(x => x.extended_dict);
const source = fs.readFileSync('ha-trace-viewer.js', 'utf8');
const oldSource = source.replace('grid-row:auto !important; grid-template-rows:none;', 'grid-row:auto !important;');
assert.notEqual(source, oldSource);
const rects = card => {
  const root = card.shadowRoot;
  const box = e => { const r = e.getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}; };
  return { viewport: innerWidth, documentWidth: document.documentElement.scrollWidth, lanesBox:box(root.querySelector('.comparison-lanes')),
    model:{selected:card._orderedComparisonRuns().map(x=>x.id),view:card._comparisonView.runs.map(x=>x.id),exportable:card._comparisonExportable()},
    unchangedPoints:[...root.querySelectorAll('[data-comparison-unchanged] .comparison-lane-point')].map(p=>{const e=p.querySelector('span:first-child'),s=getComputedStyle(e),probe=e.cloneNode();probe.textContent='M';probe.style.cssText='position:absolute;visibility:hidden;display:block;white-space:nowrap';e.parentElement.append(probe);const lineHeight=box(probe).height;probe.remove();return {box:box(p),text:box(e),lineHeight,clamp:s.webkitLineClamp,overflow:s.overflow};}),
    lanes: [...root.querySelectorAll('[data-comparison-lane]')].map(lane => ({
      box:box(lane), heading:box(lane.querySelector('h4')), dates:[...lane.querySelectorAll(':scope > time')].map(box),
      axis:box(lane.querySelector('.comparison-axis')), labels:[...lane.querySelectorAll('.comparison-axis > span')].map(box),
      line:box(lane.querySelector('.comparison-instant')), dots:[...lane.querySelectorAll('.comparison-dot')].map(box), markersHidden:lane.querySelector('.comparison-instant').getAttribute('aria-hidden'),
      status:box(lane.querySelector('[role=status]')),
      points:[...lane.querySelectorAll('.comparison-lane-point')].map(p=>{const e=p.querySelector('span:first-child'),s=getComputedStyle(e), probe=e.cloneNode();probe.textContent='M';probe.style.cssText='position:absolute;visibility:hidden;display:block;white-space:nowrap';e.parentElement.append(probe);const lineHeight=box(probe).height;probe.remove();return {box:box(p),text:box(e),lineHeight,clamp:s.webkitLineClamp,overflow:s.overflow};})
    })) };
};
function validate(m) {
  assert.equal(m.documentWidth,m.viewport); assert.equal(m.lanes.length,2); assert.deepEqual(m.model.selected,m.model.view); assert.equal(m.model.exportable,true);
  for (const l of m.lanes) {
    assert.equal(l.dates.length,1); assert.equal(l.labels.length,2); assert.ok(l.dots.length>0); assert.equal(l.markersHidden,'true'); for(const d of l.dots) assert.ok(d.left>=l.line.left-5.5 && d.right<=l.line.right+5.5); if(m.viewport<=390) assert.ok(Math.abs(l.box.width-m.lanesBox.width)<0.5);
    for (const b of [l.heading,...l.dates,l.axis,...l.labels,l.line,l.status,...l.points.map(p=>p.box)]) assert.ok(b.left>=-0.5 && b.right<=m.viewport+0.5 && b.height>0, JSON.stringify(b));
    const ordered=[l.heading,l.dates[0],l.axis,l.status,...l.points.map(p=>p.box)];
    for (let i=1;i<ordered.length;i++) assert.ok(ordered[i-1].bottom<=ordered[i].top+0.5,`overlap: ${JSON.stringify(ordered.slice(i-1,i+1))}`);
    assert.ok(l.labels[0].right<=l.labels[1].left+0.5); assert.ok(l.line.top>=Math.max(...l.labels.map(x=>x.bottom))-0.5);
    for(const p of l.points) { assert.equal(p.clamp,'3'); assert.equal(p.overflow,'hidden'); assert.ok(p.text.height<=3*p.lineHeight+1); }
  }
 for(const p of m.unchangedPoints){if(!p.box.height) continue;assert.equal(p.clamp,'3');assert.equal(p.overflow,'hidden');assert.ok(p.text.height<=3*p.lineHeight+1);assert.ok(p.box.right<=m.viewport+0.5);}
}
(async()=>{let browser;try{
 browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const proof={fixture:'two archived synthetic details',sha256:crypto.createHash('sha256').update(source).digest('hex'),viewports:{}};
 async function setup(width, js){const page=await browser.newPage({viewport:{width,height:900}});await page.setContent('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body></body>');await page.addScriptTag({content:js});await page.evaluate(async details=>{const card=document.createElement('ha-trace-viewer');document.body.append(card);const rows=details.map(x=>({id:x.run_id,item_id:x.item_id,timestamp:new Date(x.timestamp.start),automationName:'Synthetic long',automationEntity:'automation.trace_long_qa',status:'success',duration:1000,trigger:'fixture',raw:{}}));card._hass={language:'en',locale:{time_format:'24'},config:{time_zone:'Europe/Warsaw'},user:{id:'qa',is_admin:true},connection:{connected:true},states:{},callWS:async req=>details.find(x=>x.run_id===req.run_id)};card._comparisonConnectionState=true;card._lang='en';card.viewMode='all-traces';card.groupBy='none';card.traces=rows;card._allFlatTraces=rows;card.render();rows.forEach(r=>card._toggleComparisonRun(r));await card._compareSelectedRuns();},details);await page.locator('ha-trace-viewer').locator('[data-comparison-lane]').first().waitFor();return page;}
 const old=await setup(390,oldSource);const before=await old.locator('ha-trace-viewer').evaluate(rects);try{validate(before);throw Error('old layout unexpectedly passed');}catch(e){if(e.message==='old layout unexpectedly passed') throw e;proof.oldFailure=e.message;}await old.close();
 for(const width of [320,390,1280]){const page=await setup(width,source);let measured=await page.locator('ha-trace-viewer').evaluate(rects);validate(measured);

 const focus=await page.locator('ha-trace-viewer').evaluate(async card=>{let rows=card._orderedComparisonRuns();card._toggleComparisonRun(rows[0]);card._toggleComparisonRun(rows[0]);await card._compareSelectedRuns();const btn=card.shadowRoot.querySelector('#compareRuns');btn.focus();return card.shadowRoot.activeElement===btn;});assert.ok(focus);measured=await page.locator('ha-trace-viewer').evaluate(rects);validate(measured);await page.locator('ha-trace-viewer').locator('[data-comparison-unchanged]').evaluateAll(xs=>xs.forEach(x=>x.open=true));const expanded=await page.locator('ha-trace-viewer').evaluate(rects);validate(expanded);assert.ok(expanded.unchangedPoints.some(p=>p.box.height>0));await page.locator('ha-trace-viewer').locator('[data-comparison-unchanged]').evaluateAll(xs=>xs.forEach(x=>x.open=false));proof.viewports[width]={...measured,expandedPoints:expanded.unchangedPoints.length};if(width===390) globalThis.screenshotPage=page;else await page.close();}
 await globalThis.screenshotPage.screenshot({path:'docs/screenshots/card-comparison-synthetic-5.3.png',fullPage:true});await globalThis.screenshotPage.close();
 fs.writeFileSync(process.env.PROOF_PATH,JSON.stringify(proof,null,2));console.log(JSON.stringify({sha256:proof.sha256,oldFailure:proof.oldFailure,viewports:Object.keys(proof.viewports)}));
 }catch(e){console.error(e);process.exitCode=1;}finally{if(browser)await browser.close();}})();

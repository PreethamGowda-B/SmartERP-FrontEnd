import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("material writes and unconfirmed writes invalidate owner actual cost snapshot",()=>{
 const page=file("app/owner/jobs/[id]/page.tsx"),materials=file("components/job-material-panel.tsx"),cost=file("components/job-actual-cost-panel.tsx");
 assert.match(page,/onRecordsChanged=\{refreshCosts\}/);
 assert.match(page,/refreshVersion=\{costRevision\}/);
 assert.match(materials,/setNotice\(action.label\+" recorded\."\)\s+onRecordsChanged\?\.\(\)/);
 assert.match(materials,/catch\(e:any\)\{\s*\/\/[^\n]*\n\s*onRecordsChanged\?\.\(\)/);
 assert.match(cost,/loadedVersion===refreshVersion&&!loading/);
 assert.match(cost,/const s=current\?data\?\.summary:undefined/);
 assert.match(cost,/version=latestVersion.current/);
 assert.match(cost,/setLoadedVersion\(version\)/);
 assert.match(cost,/setConfirm\(false\);void refresh\(\)/);
});
test("owner detail does not invent cost, estimate, invoice or signature evidence",()=>{
 const page=file("app/owner/jobs/[id]/page.tsx");
 assert.doesNotMatch(page,/estimated_hours\s*\|\|\s*8|materials_cost\s*\|\|\s*0|Enterprise Client|VERIFIED/);
 assert.match(page,/No invoice status recorded/);
 assert.match(page,/invoiceClosed \? "View Invoice" : "Issue Invoice"/);
 assert.match(page,/skipCache:true/);
 assert.match(page,/String\(job.id\)!==jobId/);
 assert.match(page,/activeJobId.current!==jobId/);
});
test("unavailable inventory is not reported healthy",()=>{
 const source=file("components/proactive-ai-insights.tsx");
 assert.match(source,/setAvailable\(false\)/);
 assert.match(source,/if \(Array.isArray\(data\)\) \{\s*setLowStockItems\(data\)\s*setAvailable\(true\)/);
 assert.match(source,/if\(!available\).*Inventory alert status unavailable/);
});
test("notification prompt dismissal survives portal route changes during session",()=>{
 const source=file("components/notification-permission-prompt.tsx");
 assert.match(source,/"smarterp:notification-prompt-dismissed:"\+accountKey/);
 assert.match(source,/sessionStorage.setItem\(dismissKey,"1"\)/);
 assert.match(source,/sessionStorage.getItem\(dismissKey\)==="1"/);
 assert.match(source,/onClick=\{dismiss\}/);
});

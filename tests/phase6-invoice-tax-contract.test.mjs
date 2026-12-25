import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("direct invoice creation, invoice display and printing preserve explicitly selected zero GST",()=>{
 assert.match(file("components/direct-invoice-modal.tsx"),/gst_rate: Number\(gstRate \?\? 18\)/);
 for(const p of ["components/invoice-view-modal.tsx","lib/invoice-print.ts"]){
  const source=file(p);assert.match(source,/invoice\.gst_rate \?\? 18/);assert.doesNotMatch(source,/invoice\.gst_rate \|\| 18/);
 }
});
test("job invoice editor preserves the explicit tax and charge fields sent to canonical backend",()=>{
 const source=file("app/owner/jobs/[id]/invoice-editor/page.tsx");
 for(const field of ["equipment_charges: equipmentCharges","transport_charges: transportCharges","discount_amount: discountAmount","gst_rate: gstRate","is_inter_state: isInterState"])assert.ok(source.includes(field),field);
 assert.match(source,/setGstRate\(p\.gst_rate \?\? 18\)/);
});

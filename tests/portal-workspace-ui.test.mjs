
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const portals={owner:["components/owner-layout.tsx","app/owner/page.tsx"],hr:["components/hr-layout.tsx","app/hr/page.tsx"],employee:["components/employee-layout.tsx","app/employee/page.tsx"],customer:["app/customer/layout.tsx","app/customer/dashboard/page.tsx"],superadmin:["components/admin-layout.tsx","app/[adminRoute]/page.tsx"]};
test("each of the five existing portal shells adopts the visual workspace without moving authentication",()=>{
 for(const [portal,[layout,page]] of Object.entries(portals)){
  assert.ok(read(layout).includes(`data-portal="${portal}"`),portal);
  assert.ok(read(page).includes(`<PortalHeroArt portal="${portal}" />`),portal);
  assert.match(read(page),/erp-hero-inner/);
 }
 assert.match(read("components/owner-layout.tsx"),/if \(!user \|\| !OWNER_ROLES.includes\(user.role\)\)/);
 assert.match(read("components/hr-layout.tsx"),/user.role !== "hr" && user.role !== "owner"/);
 assert.match(read("components/employee-layout.tsx"),/!EMPLOYEE_ROLES.includes\(user.role\)/);
 assert.match(read("components/admin-layout.tsx"),/apiClient<\{ authorized: boolean \}>\("\/api\/admin\/access"\)/);
 assert.match(read("app/customer/dashboard/page.tsx"),/if \(authLoading \|\| !isAuthenticated\)/);
});
test("3D illustration is decorative, network-free, motion-aware, and compact",()=>{
 const art=read("components/portal-hero-art.tsx"),css=read("app/portal-workspace.css");
 assert.match(art,/aria-hidden="true"/);
 assert.doesNotMatch(art,/fetch\(|useEffect|<canvas|"use client"/);
 assert.match(css,/perspective: 480px/);
 assert.match(css,/prefers-reduced-motion: reduce/);
 assert.match(css,/\.erp-workspace \.erp-art-scene, \.erp-workspace \.erp-dashboard-grid > \* \{ animation: none/);
 assert.match(css,/@container \(min-width: 720px\)/);
 assert.match(css,/\.erp-hero \.erp-hero-art \{ display: none/);
 assert.match(css,/@media \(hover: hover\) and \(pointer: fine\)/);
});
test("navigation keeps actual active-route decisions and semantic affordances",()=>{
 assert.match(read("components/nav-link.tsx"),/aria-current=\{\(active \?\? pathname === href\) \? "page"/);
 for(const p of ["owner","hr","employee"]){
   const s=read(`components/${p}-sidebar.tsx`);
   assert.match(s,/data-collapsed=\{isCollapsed\}/);
   assert.match(s,/active=\{isActive\}/);
   assert.match(s,/aria-expanded=\{isMobileMenuOpen\}/);
 }
 assert.match(read("components/admin/AdminSidebar.tsx"),/aria-current=\{isActive \? "page"/);
 assert.match(read("components/mobile-bottom-nav.tsx"),/aria-current=\{active \? "page"/);
});
test("shared enterprise status chips retain explicit status tones and long labels wrap",()=>{
 assert.match(read("components/ui/enterprise.tsx"),/data-status-tone=\{tone\}/);
 assert.match(read("components/ui/enterprise.tsx"),/text-foreground break-words/);
 assert.match(read("app/portal-workspace.css"),/\[data-status-tone="danger"\]/);
 assert.match(read("app/portal-workspace.css"),/\[data-status-tone="success"\]/);
});


test("owner dashboard uses actual current ratios rather than fictional historical sparklines",()=>{
 const page=read("app/owner/page.tsx");
 assert.doesNotMatch(page,/<KpiSparkline/);
 assert.match(page,/Math.min\(100, attendancePct\)/);
 assert.match(page,/Math.min\(100, Number\(budgetUtil\) \|\| 0\)/);
 assert.ok(page.indexOf("<BusinessActionCenter />")<page.indexOf("<SubscriptionStatus />"));
});

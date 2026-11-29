import { chromium } from '@playwright/test';
const OV={users:{total:1234,verified:1100,admins:3,locked:5},subscriptions:{total:200,active:150,entitledStatuses:[],byStatus:[{status:'active',count:150},{status:'canceled',count:50}]},orders:{total:500,byStatus:[{status:'paid',count:400},{status:'pending',count:100}],paidByCurrency:[{currency:'CNY',paidOrders:400,revenueMinor:4000000}]},coupons:{total:20,enabled:15,settledRedemptions:80},invites:{codes:30,codesDisabled:5,referrals:100,referralsActivated:60,referralsRewarded:50}};
const U={items:[{id:23,email:'allen030703@163.com',isVerified:true,isAdmin:true,locked:false,lockedUntil:null,createdAt:1730000000000,storageUsedBytes:0,storageQuotaBytes:104857600},{id:21,email:'18801372108@163.com',isVerified:true,isAdmin:false,locked:false,lockedUntil:null,createdAt:1729000000000,storageUsedBytes:1048,storageQuotaBytes:104857600},{id:15,email:'xavierlight@163.com',isVerified:true,isAdmin:false,locked:true,lockedUntil:null,createdAt:1728000000000,storageUsedBytes:2048,storageQuotaBytes:104857600}],total:3,limit:20,offset:0};
const DET={user:{id:23,email:'allen030703@163.com',isVerified:true,isAdmin:true,locked:false,lockedUntil:null,createdAt:1730000000000,storageUsedBytes:0,storageQuotaBytes:104857600,failedLoginAttempts:0,termsAcceptedAt:1730000000000,termsDocumentVersion:'v1.2',tokenVersion:0},counts:{passkeys:0,operations:0,notifications:0},devices:[],entitlements:[{capability:'sync',allowed:true,reason:null,sources:[{provider:'stripe',priceId:'price_x',currentPeriodEnd:1800000000000}]},{capability:'ai',allowed:false,reason:'NO_SUBSCRIPTION',sources:[]}],subscriptions:[],orders:[]};
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:1440,height:900},locale:'zh-CN'});
const page=await ctx.newPage();
await page.addInitScript(()=>{ window.__ADMIN_DEV__={baseUrl:'http://localhost:4174'}; });
const j=(o)=>r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
// catch-all 先注册（Playwright 后注册优先），specific 覆盖
await page.route('**/api/admin/**',j({items:[],total:0,limit:20,offset:0}));
await page.route('**/api/auth/central/config',j({mode:'local'}));
await page.route('**/api/admin/overview',j(OV));
await page.route('**/api/admin/users**',j(U));
await page.route('**/api/admin/users/*',j(DET));
const B='http://localhost:4174';
let ok=false;
for (const p of ['/app/admin','/admin']) { try { const resp=await page.goto(B+p,{waitUntil:'domcontentloaded'}); if(resp&&resp.status()<400){ok=true;break;} } catch(e){} }
await page.getByTestId('privacy-consent-accept').click({timeout:5000}).catch(()=>{});
await page.waitForTimeout(2500);
await page.screenshot({path:'/tmp/adm-01-overview.png'});
await page.getByRole('button',{name:'用户'}).first().click({timeout:4000}).catch(()=>{});
await page.waitForTimeout(1500);
await page.screenshot({path:'/tmp/adm-02-users.png'});

await page.waitForTimeout(1200);
await page.screenshot({path:'/tmp/adm-03-users-detail.png'});

await page.getByRole('button',{name:'Revenue & subscription'}).first().click({timeout:4000}).catch(()=>{});
await page.waitForTimeout(1200); await page.screenshot({path:'/tmp/adm-04-revenue.png'});
await page.getByRole('button',{name:'System'}).first().click({timeout:4000}).catch(()=>{});
await page.waitForTimeout(1200); await page.screenshot({path:'/tmp/adm-05-system.png'});
await b.close(); console.log('done ok='+ok);

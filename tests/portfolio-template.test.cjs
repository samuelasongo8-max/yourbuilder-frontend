"use strict";
const assert=require("node:assert/strict");
const {buildTemplateViewModel}=require("../templates/content-normalizer.js");
const {renderTemplate,safeUrl}=require("../templates/portfolio/renderer.js");
const registry=require("../templates/registry.js");
(async()=>{
  const site={name:"<Maya & Co>",about:"Design <systems> for people.",contact:"hello@maya.test",location:"Lagos",pages:[
    {id:"home",name:"Home",hero:{title:"Make ideas visible",text:"A <creative> partner",button:"Work with me",imageKey:"hero"},sections:[{id:"plain",title:"About <work>",text:"Text only",imageKey:""},{id:"visual",title:"Visual work",text:"With an image",imageKey:"section"}]},
    {id:"work",name:"Work",hero:{title:"Selected work",text:"Projects",button:"",imageKey:""},sections:[]}
  ],activePage:"work",templateData:{portfolio:{professionalTitle:"Product designer",skills:[{id:"skill-1",name:"Strategy",level:"Advanced"},{id:"skill-2",name:"UI design",level:""}],projects:[{id:"project-1",title:"Atlas <app>",description:"A useful product",url:"https://example.test/work",imageKey:"project"},{id:"project-2",title:"No image",description:"Text project",url:"",imageKey:""}],experience:[{id:"exp-1",role:"Lead designer",organization:"Studio",description:"Built products."}],unknownField:"keep me"}},footer:{text:"© 2026 Maya",email:"footer@maya.test",location:"Nigeria"}};
  const before=JSON.stringify(site);
  const model=await buildTemplateViewModel(site,"portfolio",async key=>({hero:"https://cdn.test/hero.jpg",section:"blob:https://cdn.test/section"}[key]||null));
  const result=renderTemplate(model,{imageUrls:{project:"https://cdn.test/project.jpg"}});
  assert.equal(registry.getTemplateById("portfolio").access,"free");
  assert.ok(result.html.includes("Maya &amp; Co"));
  assert.ok(result.html.includes("Product designer"));
  assert.ok(result.html.includes("Make ideas visible"));
  assert.ok(result.html.includes("Strategy"));
  assert.ok(result.html.includes("Atlas &lt;app&gt;"));
  assert.ok(result.html.includes("Lead designer"));
  assert.ok(result.html.includes("https://cdn.test/hero.jpg"));
  assert.ok(result.html.includes("blob:https://cdn.test/section"));
  assert.ok(result.html.includes("https://cdn.test/project.jpg"));
  assert.ok(result.html.includes('data-portfolio-page="home"'));
  assert.ok(result.html.includes('data-portfolio-page="work"'));
  assert.ok(result.html.includes('data-portfolio-page-content="work"'));
  assert.equal((result.html.match(/portfolio-project has-image/g)||[]).length,1);
  assert.ok(result.html.includes("mailto:footer@maya.test"));
  assert.equal(safeUrl("javascript:alert(1)"),null);
  assert.equal(safeUrl("data:text/html,unsafe"),null);
  assert.ok(!result.html.includes("<Maya & Co>"));
  assert.ok(!renderTemplate({site:{},navigation:{},footer:{}}).html.includes("No portfolio content is available."));
  assert.doesNotThrow(()=>renderTemplate(null));
  assert.equal(JSON.stringify(site),before);
  assert.ok(!result.html.includes("localStorage"));
  assert.ok(!result.html.includes("yourbuilder_images"));
  assert.ok(!result.html.includes("currentSite"));
  console.log("Portfolio template renderer: PASS");
})().catch(error=>{console.error(error);process.exitCode=1;});

const assert=require('node:assert/strict');
const dashboard=require('../js/template-dashboard.js');
const configs=require('../templates/dashboard-configs.js');
const templateData=require('../templates/template-data.js');

function site(){return{design:'business',activePage:'home',pages:[{id:'home',hero:{title:'Old hero'},sections:[],templateData:{business:{products:[{id:'product-fixed',name:'Existing',description:'Keep this',unknown:'preserve'}]}}}],templateData:{}};}

{
 const s=site();
 assert.equal(dashboard.read(s,'page.hero.title'),'Old hero');
 dashboard.write(s,'page.hero.title','New hero');
 dashboard.write(s,'site.name','Example');
 assert.equal(s.pages[0].hero.title,'New hero');
 assert.equal(s.name,'Example');
}

{
 assert.equal(dashboard.validate({label:'Email',type:'email'},'bad'),'Email must be a valid email address.');
 assert.match(dashboard.validate({label:'Bio',type:'textarea',maxWords:2},'one two three'),/2 words/);
 assert.equal(dashboard.validate({label:'Name',type:'text',required:true},''),'Name is required.');
}

{
 const s=site();
 const field=configs.getDashboardConfig('business').sections[0].fields.find(f=>f.id==='page.templateData.business.products');
 const items=dashboard.repeaterItems(s,field);
 const created=templateData.createRepeatableItem('business','products',{name:'Added'},items);
 items.push(created);
 assert.equal(items[0].id,'product-fixed');
 assert.equal(items[0].unknown,'preserve');
 assert.equal(items[1].name,'Added');
 assert.ok(items[1].id);
}

{
 const s=site();
 const html=dashboard.render({site:s,configs,templateData});
 assert.match(html,/Template content/);
 assert.match(html,/Company name/);
 assert.match(html,/Products/);
 assert.match(html,/Existing/);
}

{
 const listeners=new Map();
 const root={
  innerHTML:'',
  ownerDocument:{createElement(){return{};}},
  querySelectorAll(){return[];},
  querySelector(){return null;},
  addEventListener(type,listener){
   if(!listeners.has(type))listeners.set(type,new Set());
   listeners.get(type).add(listener);
  },
  removeEventListener(type,listener){listeners.get(type)?.delete(listener);}
 };
 const options={site:site(),configs,templateData};
 dashboard.mount(root,options);
 dashboard.mount(root,options);
 assert.equal(listeners.get('input').size,1);
 assert.equal(listeners.get('change').size,1);
 assert.equal(listeners.get('click').size,1);
}

console.log('template-dashboard tests passed');

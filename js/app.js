"use strict";
const KEY="sitebuilder_v1_state", DB_NAME="yourbuilder_images", DB_STORE="images";
const starter={users:[],current:null,sites:{}};
let state=loadState(), editorTab="content", imageStatus="";
const imageObjectUrls=new Map();
const partnerImageDrafts=new Map();
let backendUser=null,backendWebsiteId=null,backendReady=false,backendWasConnected=false,backendSyncTimer=null,backendSyncQueue=Promise.resolve(),backendPendingSnapshot=null,backendSaveStatus="";
let premiumSubpagesAccess=false,premiumSubpagesData=null,premiumSubpagesError=null;
let workspaceVideoCleanup=null;
let platformUserCountPolling=null;
function loadState(){try{return JSON.parse(localStorage.getItem(KEY)||"null")||structuredClone(starter)}catch{return structuredClone(starter)}}
function clearPlatformUserCountPolling(){if(platformUserCountPolling!==null){clearInterval(platformUserCountPolling);platformUserCountPolling=null}}
function setupPlatformUserCount(root){
  if(!root||typeof root.querySelector!=="function")return;
  const output=root.querySelector("[data-platform-user-count]");
  if(!output)return;
  const refresh=async()=>{
    if(!backendReady||typeof YourBuilderAPI==="undefined"||typeof YourBuilderAPI.getPlatformUserCount!=="function")return;
    try{
      const result=await YourBuilderAPI.getPlatformUserCount();
      if(Number.isSafeInteger(result?.userCount)&&result.userCount>=0&&output.isConnected!==false)output.textContent=String(result.userCount);
    }catch{
      if(output.isConnected!==false)output.textContent="—";
    }
  };
  output.textContent="—";
  refresh();
  platformUserCountPolling=setInterval(refresh,15000);
}
function legacyTestContext(){return Boolean(window&&!window.location&&!window.YourBuilderAPI)}
function save(){
  if(!backendWasConnected){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(error){console.warn('YourBuilder local cache could not be updated:',error)}}
  if(backendReady){
    backendPendingSnapshot=JSON.parse(JSON.stringify(currentSite()));
    backendSaveStatus='Saving to Supabase';
    updateBackendSaveStatus();
    clearTimeout(backendSyncTimer);
    backendSyncTimer=setTimeout(()=>flushBackendSave().catch(()=>{}),300);
  }
}
function updateBackendSaveStatus(){const element=document.getElementById('backend-save-status');if(element){element.textContent=backendSaveStatus;element.className='small '+(backendSaveStatus.startsWith('Could not')?'error':'muted')}}
async function flushBackendSave(){
  clearTimeout(backendSyncTimer);backendSyncTimer=null;
  if(!backendReady||!backendPendingSnapshot)return backendSyncQueue;
  const snapshot=backendPendingSnapshot;backendPendingSnapshot=null;
  backendSyncQueue=backendSyncQueue.catch(()=>{}).then(()=>YourBuilderAPI.syncWebsite(backendWebsiteId,snapshot));
  try{
    await backendSyncQueue;
    backendSaveStatus='Saved to Supabase';
    updateBackendSaveStatus();
    if(backendPendingSnapshot)return flushBackendSave();
  }catch(error){
    backendSaveStatus=`Could not save to Supabase: ${error.message}`;
    backendPendingSnapshot=backendPendingSnapshot||snapshot;
    updateBackendSaveStatus();
    throw error;
  }
  return backendSyncQueue;
}
function backendSiteFromResponse(result,email){
  const website=result.website||{},settings=website.settings||{},legacy=settings.legacyWebsite||{};
  const site={...settings,...legacy,...(settings.legacySettings||{}),email,name:website.name,design:website.templateId,
    pages:(result.pages||[]).map(page=>({id:page.stableId,name:page.name,order:page.order,content:page.content??'',hero:page.hero||{},sections:page.sections||[],templateData:page.templateData||{}}))};
  delete site.legacyWebsite;delete site.legacySettings;
  if(website.organization){site.contact=website.organization.contact||site.contact||'';site.location=website.organization.location||site.location||'';if(website.organization.logo)site.logo=website.organization.logo}
  if(!site.pages.length)site.pages=[defaultPage()];
  site.activePage=site.pages.some(page=>page.id===site.activePage)?site.activePage:site.pages[0].id;
  return normalizeSite(site);
}
async function openBackendDashboard(user,legacySite){
  backendUser=user;
  state.current=user.email;
  const response=await YourBuilderAPI.listWebsites();
  if(response.websites?.length){
    const website=await YourBuilderAPI.getWebsite(response.websites[0]._id);
    backendWebsiteId=String(website.website._id);
    state.current=user.email;
    state.sites[user.email]=backendSiteFromResponse(website,user.email);
    if(legacySite?.design==='nonprofit'&&Array.isArray(legacySite.communityStories)&&legacySite.communityStories.length&&(!Array.isArray(state.sites[user.email].communityStories)||!state.sites[user.email].communityStories.length))state.sites[user.email].communityStories=legacySite.communityStories;
  }else if(legacySite){
    const backup=await buildLegacyBackupData(legacySite);
    const imported=await YourBuilderAPI.importLegacy(backup);
    backendWebsiteId=String(imported.website._id);
    const website=await YourBuilderAPI.getWebsite(backendWebsiteId);
    state.current=user.email;
    state.sites[user.email]=backendSiteFromResponse(website,user.email);
  }else{
    state.current=user.email;
    const site=defaultSite(user.email);
    const created=await YourBuilderAPI.createSite(site);
    backendWebsiteId=String(created._id);
    state.sites[user.email]=site;
  }
  state.users=[];
  backendReady=true;
  backendWasConnected=true;
  await refreshPremiumSubpagesAccess();
  removeLegacyCredential(user.email);
  backendSaveStatus='Connected to Supabase';
  save();
  render();
}
function removeLegacyCredential(email){try{const cached=JSON.parse(localStorage.getItem(KEY)||'null');if(!cached||!Array.isArray(cached.users))return;cached.users=cached.users.filter(user=>user.email!==email);localStorage.setItem(KEY,JSON.stringify(cached))}catch(error){console.warn('Legacy browser credentials could not be cleared:',error)}}
function esc(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c])}
const MAX_SECTION_WORDS=250;
const ACCESS_POLICY=Object.freeze({allFeaturesFree:true});
function hasFeatureAccess(site){return ACCESS_POLICY.allFeaturesFree||String(site.plan||'').toLowerCase()==='premium'}
const sectionDraftValues=new WeakMap();
function countSectionWords(value){const words=String(value||'').match(/[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*/gu);return words?words.length:0}
function trimSectionWords(value,limit=MAX_SECTION_WORDS){const text=String(value||''),words=[...text.matchAll(/[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*/gu)];if(words.length<=limit)return text;const last=words[limit-1],end=last.index+last[0].length,tail=(text.slice(end).match(/^[^\p{L}\p{N}]*/u)||[''])[0];return(text.slice(0,end)+tail).trimEnd()}
function sectionWordLimitMessage(textarea){const count=countSectionWords(textarea.value),saved=Number(textarea.dataset.savedWordCount||0);if(count>MAX_SECTION_WORDS){return saved>MAX_SECTION_WORDS?`This saved paragraph has ${saved} words. It is preserved; saving a shorter version will ask before trimming it.`:'Maximum 250 words allowed.'}return count===MAX_SECTION_WORDS?'Maximum 250 words allowed':''}
function updateSectionWordCounter(textarea,message){const count=countSectionWords(textarea.value),counter=document.getElementById('section-word-count-'+textarea.dataset.sectionIndex),notice=document.getElementById('section-word-message-'+textarea.dataset.sectionIndex);if(counter)counter.textContent=`${count} / ${MAX_SECTION_WORDS} words`;if(notice)notice.textContent=message??sectionWordLimitMessage(textarea)}
function rememberSectionParagraph(textarea){sectionDraftValues.set(textarea,textarea.value)}
function handleSectionParagraphInput(textarea,event){const previous=sectionDraftValues.get(textarea)??textarea.value,oldCount=countSectionWords(previous),count=countSectionWords(textarea.value),saved=Number(textarea.dataset.savedWordCount||0),paste=/^insertFromPaste|^insertFromDrop/.test(event?.inputType||'');let message='';if(count>MAX_SECTION_WORDS){if(paste||oldCount<=MAX_SECTION_WORDS||saved<=MAX_SECTION_WORDS){textarea.value=trimSectionWords(textarea.value);message='Maximum 250 words allowed. Extra words were removed.'}else if(count>oldCount){textarea.value=previous;message='This saved paragraph is over 50 words. Remove words before adding more.'}}sectionDraftValues.set(textarea,textarea.value);updateSectionWordCounter(textarea,message||undefined)}
function validatedSectionParagraphs(indices){const textareas=indices.map(index=>document.getElementById('section-text-'+index));if(textareas.some(textarea=>!textarea))return null;const overLimit=textareas.map((textarea,position)=>({textarea,index:indices[position],count:countSectionWords(textarea.value)})).filter(item=>item.count>MAX_SECTION_WORDS);if(overLimit.length){const labels=overLimit.map(item=>`Section ${item.index+1} (${item.count} words)`).join(', ');if(!confirm(`${labels} exceed the 250-word limit. Trim each paragraph to its first 50 words and save?`)){for(const item of overLimit)updateSectionWordCounter(item.textarea,'Maximum 250 words allowed. Shorten this paragraph before saving.');return null}for(const item of overLimit){item.textarea.value=trimSectionWords(item.textarea.value);sectionDraftValues.set(item.textarea,item.textarea.value);item.textarea.dataset.savedWordCount=String(countSectionWords(item.textarea.value));updateSectionWordCounter(item.textarea,'Paragraph trimmed to 50 words after your confirmation.')}}return textareas.map(textarea=>textarea.value)}
function id(){return "page-"+Date.now()+"-"+Math.random().toString(36).slice(2,8)}
function defaultPage(name="Home",pageId="home"){return{id:pageId,name,content:"",about:"",services:"",templateData:{},hero:{title:"Welcome to my website",text:"Tell visitors why they should choose you.",button:"Contact us",imageKey:""},sections:Array.from({length:5},(_,i)=>({title:i===0&&pageId==="home"?"Our mission":`Section ${i+1}`,text:i===0&&pageId==="home"?"Our mission is to remove barriers to education and opportunity for vulnerable girls, teenage mothers and young women by providing educational support, literacy, mentorship, health support, practical skills and pathways toward economic empowerment and self-reliance.":"Add useful information for your visitors.",imageKey:""}))}}
function defaultFooter(){return{text:"© "+new Date().getFullYear()+" My New Website. All rights reserved.",email:"hello@example.com",location:"Kenya"}}
function defaultSite(email){return{email,plan:"free",design:"simple",name:"My New Website",tagline:"Welcome to my website",about:"Tell visitors about yourself, your organization or your business.",services:"Our services and activities will appear here.",contact:"hello@example.com",location:"Kenya",logo:"",pages:[defaultPage()],activePage:"home",footer:defaultFooter(),templateData:{},updated:new Date().toISOString()}}
function normalizeSite(site){
  if(!site||typeof site!=="object")return defaultSite("");
  const defaults=defaultSite(site.email||"");
  const sourcePages=Array.isArray(site.pages)&&site.pages.length?site.pages:[defaultPage()];
  const homeIndex=sourcePages.findIndex(page=>page&&
    (page.id==="home"||String(page.name||"").trim().toLowerCase()==="home"));
  const primaryIndex=homeIndex>=0?homeIndex:0;
  const legacyTemplateData=site.templateData&&typeof site.templateData==="object"?site.templateData:{};
  const pages=sourcePages.map((page,index)=>{
    const source=page&&typeof page==="object"?page:{};
    const pageId=typeof source.id==="string"&&source.id.trim()?source.id:`page-${index+1}`;
    const f=defaultPage(source.name||`Page ${index+1}`,pageId);
    const legacy=source.content||"";
    const sourceSections=Array.isArray(source.sections)?source.sections:f.sections;
    const pageTemplateData=source.templateData&&typeof source.templateData==="object"?{...source.templateData}:{};
    if(index===primaryIndex){
      Object.keys(legacyTemplateData).forEach(templateId=>{
        if(!Object.prototype.hasOwnProperty.call(pageTemplateData,templateId)){
          pageTemplateData[templateId]=JSON.parse(JSON.stringify(legacyTemplateData[templateId]));
        }
      });
    }
    return{
      ...f,...source,id:pageId,
      about:source.about!==undefined?source.about:(index===primaryIndex?site.about:""),
      services:source.services!==undefined?source.services:(index===primaryIndex?site.services:""),
      templateData:pageTemplateData,
      hero:{
        ...f.hero,...(source.hero||{}),
        title:source.hero?.title||(index===primaryIndex?site.tagline||f.hero.title:f.hero.title),
        text:source.hero?.text||(legacy||f.hero.text)
      },
      sections:sourceSections.map((section,n)=>({...f.sections[n],...(section&&typeof section==="object"?section:{})}))
    };
  });
  const normalized={
    ...defaults,...site,pages,
    templateData:legacyTemplateData,
    activePage:pages.some(page=>page.id===site.activePage)?site.activePage:pages[0].id,
    footer:{...defaultFooter(),email:site.contact||"hello@example.com",location:site.location||"Kenya",...(site.footer||{})}
  };
  return normalized;
}
function currentSite(){const site=state.sites[state.current];if(site)state.sites[state.current]=normalizeSite(site);return state.sites[state.current]}
function updateSite(patch,redraw=true){Object.assign(currentSite(),patch,{updated:new Date().toISOString()});save();if(redraw)render()}
function selectedPage(){const s=currentSite();return s.pages.find(p=>p.id===s.activePage)||s.pages[0]}
function primaryPage(site=currentSite()){return site.pages.find(page=>page.id==="home")||site.pages.find(page=>String(page.name||"").trim().toLowerCase()==="home")||site.pages[0]}
function openDB(){return new Promise((resolve,reject)=>{if(!window.indexedDB)return reject(new Error("IndexedDB is unavailable in this browser."));const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(DB_STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(new Error("Image storage could not be opened."))})}
async function dbPut(key,blob){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,"readwrite");tx.objectStore(DB_STORE).put(blob,key);tx.oncomplete=()=>{const old=imageObjectUrls.get(key);if(old){URL.revokeObjectURL(old);imageObjectUrls.delete(key)}resolve()};tx.onerror=()=>reject(new Error("Image could not be saved."))})}
async function dbGet(key){if(!key)return null;const db=await openDB();return new Promise((resolve,reject)=>{const r=db.transaction(DB_STORE).objectStore(DB_STORE).get(key);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(new Error("Image could not be loaded."))})}
function blobDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==="string"?resolve(reader.result):reject(new Error("An image could not be encoded for backup."));reader.onerror=()=>reject(new Error("An image could not be read for backup."));reader.readAsDataURL(blob)})}
async function dbDelete(key){if(!key)return;if(typeof YourBuilderAPI!=='undefined'&&YourBuilderAPI.mediaUrl(key)){await YourBuilderAPI.deleteImage(backendWebsiteId,key);return}const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,"readwrite");tx.objectStore(DB_STORE).delete(key);tx.oncomplete=()=>{const old=imageObjectUrls.get(key);if(old){URL.revokeObjectURL(old);imageObjectUrls.delete(key)}resolve()};tx.onerror=()=>reject(new Error("Image could not be removed."))})}
function imageKey(kind,index){const p=selectedPage(),suffix=index===null||index===undefined?"":":"+encodeURIComponent(String(index));return `${state.current}:${currentSite().email}:${p.id}:${kind}${suffix}`}
async function prepareImage(file){const allowed=["image/jpeg","image/png","image/webp","image/gif"];if(!file||!allowed.includes(file.type))throw new Error("Choose a PNG, JPEG, WebP, or GIF image.");if(file.size>10*1024*1024)throw new Error("Image is too large. Choose an image smaller than 10 MB.");let bitmap;try{bitmap=await createImageBitmap(file)}catch{throw new Error("This image is corrupt or cannot be decoded.")}const max=1600,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height)),w=Math.max(1,Math.round(bitmap.width*scale)),h=Math.max(1,Math.round(bitmap.height*scale));const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;canvas.getContext("2d").drawImage(bitmap,0,0,w,h);bitmap.close?.();const blob=await new Promise(r=>canvas.toBlob(r,"image/webp",.82));if(!blob)throw new Error("Image compression failed.");return blob}
async function blobURL(key){const remote=typeof YourBuilderAPI!=='undefined'?YourBuilderAPI.mediaUrl(key):'';if(remote)return remote;if(imageObjectUrls.has(key))return imageObjectUrls.get(key);const blob=await dbGet(key);if(!blob)return"";if(!URL||typeof URL.createObjectURL!=="function")throw new Error("Image preview URLs are unavailable in this browser.");const url=URL.createObjectURL(blob);imageObjectUrls.set(key,url);return url}

function communityStoriesFor(site=currentSite()){return CommunityUpdates.sortStories(Array.isArray(site.communityStories)?site.communityStories:[])}
async function uploadCommunityStoryImage(file,site=currentSite()){const blob=await prepareImage(file),name=(file.name||'story-image').replace(/\.[^.]+$/,'')+'.webp',upload=new File([blob],name,{type:blob.type});let key;if(backendReady)key=(await YourBuilderAPI.uploadImage(backendWebsiteId,upload)).key;else{key=`${state.current}:${site.email}:community-story:${id()}`;await dbPut(key,blob)}return{key,url:await blobURL(key)}}
async function deleteCommunityStoryImage(key){if(typeof key!=='string'||!key)return;if(typeof YourBuilderAPI!=='undefined'&&YourBuilderAPI.mediaUrl(key)){await dbDelete(key);return}const prefix=`${state.current}:${currentSite().email}:`;if(key.startsWith(prefix))await dbDelete(key)}
async function manageCommunityStories(){const site=currentSite();if(site.design!=='nonprofit'||nonprofitVersion(site)!=='premium')return overview();const stories=communityStoriesFor(site);await Promise.all(stories.map(async story=>{try{story.imagePreview=await blobURL(story.image||story.imageKey||'')}catch{story.imagePreview=''}}));const content=heading('Community Updates & Stories','Add, preview, publish, and manage stories for your Premium Nonprofit website.')+'<div class="auvd-dashboard-note">Stories are saved with this website. Drafts stay private until you publish them.</div>'+CommunityUpdates.renderManager(stories);layout('stories',content);const root=document.getElementById('community-stories-manager');if(root)CommunityUpdates.mountManager(root,stories,async next=>{const activeSite=currentSite(),previous=activeSite.communityStories;activeSite.communityStories=next;save();try{if(backendReady)await flushBackendSave()}catch(error){activeSite.communityStories=previous;save();throw error}await manageCommunityStories()},{onUpload:file=>uploadCommunityStoryImage(file,site),onDeleteImage:deleteCommunityStoryImage})}
async function uploadPremiumSubpageMedia(file){if(!premiumSubpagesAccess||!backendReady)throw new Error('An active Premium subscription and database connection are required.');if(!YourBuilderAPI.uploadImage)throw new Error('Media uploads are unavailable. Refresh and try again.');let upload=file;if(file.type.startsWith('image/')){const blob=await prepareImage(file);upload=new File([blob],(file.name||'subpage-image').replace(/\.[^.]+$/,'')+'.webp',{type:blob.type});if(upload.size>5*1024*1024)throw new Error('The optimized image is larger than the 5 MB storage limit.')}const uploaded=await YourBuilderAPI.uploadImage(backendWebsiteId,upload);return{key:uploaded.key,url:await blobURL(uploaded.key)}}
async function manageSubpages(){
  const site=currentSite();
  if(site.design!=='nonprofit'||nonprofitVersion(site)!=='premium'||!backendReady)return overview();
  const allowed=await refreshPremiumSubpagesAccess();
  if(!allowed){
    const status=premiumSubpagesError?.status;
    const title=status===401?'Sign in again':status===403?'Premium access required':'Subpages unavailable';
    const message=status===401
      ?'Your session is missing or expired. Sign in again, then reload Manage Subpages.'
      :premiumSubpagesError?.message||'The subpages could not be loaded. Try again shortly.';
    layout('subpages',heading('Manage Subpages','Subpage data could not be loaded.')+`<div class="card"><h2>${esc(title)}</h2><p class="muted">${esc(message)}</p></div>`);
    return;
  }
  const module=window.YourBuilderNonprofitPremiumDashboard;
  if(!module?.mountSubpages)return overview();
  layout('subpages','<div id="premium-subpages-root"></div>');
  const root=document.getElementById('premium-subpages-root');
  if(root)module.mountSubpages(root,{value:premiumSubpagesData,onUpload:uploadPremiumSubpageMedia,onSave:async value=>{const result=await YourBuilderAPI.savePremiumSubpages(backendWebsiteId,value);premiumSubpagesData=result;return result}});
}
function nonprofitPartnersData(site=currentSite()){const page=primaryPage(site);page.templateData=page.templateData&&typeof page.templateData==='object'?page.templateData:{};page.templateData.nonprofit=window.YourBuilderTemplateData.normalizeTemplateData('nonprofit',page.templateData.nonprofit);return page.templateData.nonprofit}
function partnerPreview(id,url,name){const preview=document.getElementById('partner-logo-preview-'+id);if(!preview)return;preview.replaceChildren();if(url){const image=document.createElement('img');image.src=url;image.alt=name+' logo preview';image.onerror=()=>{preview.textContent=name||'Logo preview unavailable'};preview.appendChild(image)}else preview.textContent=name||'No logo selected'}
function managePartners(){const site=currentSite();if(site.design!=='nonprofit')return overview();const data=nonprofitPartnersData(site);const rows=data.partners.map((partner,index)=>`<article class="partner-admin-item" data-partner-id="${esc(partner.id)}"><div class="sectionhead"><h2>${esc(partner.name||'New partner')}</h2><div class="partner-admin-order"><button type="button" class="outline" aria-label="Move ${esc(partner.name||'partner')} up" onclick="movePartner('${esc(partner.id)}',-1)" ${index===0?'disabled':''}>?</button><button type="button" class="outline" aria-label="Move ${esc(partner.name||'partner')} down" onclick="movePartner('${esc(partner.id)}',1)" ${index===data.partners.length-1?'disabled':''}>?</button></div></div><div class="field"><label for="partner-name-${esc(partner.id)}">Partner name</label><input id="partner-name-${esc(partner.id)}" type="text" maxlength="120" value="${esc(partner.name||'')}" required></div><div class="field"><label for="partner-logo-file-${esc(partner.id)}">Logo image</label><div class="partner-logo-preview" id="partner-logo-preview-${esc(partner.id)}">${partner.imageKey?'Loading saved logo...':'No logo selected'}</div><input id="partner-logo-file-${esc(partner.id)}" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp,.png,.jpg,.jpeg,.svg,.webp" onchange="previewPartnerLogo('${esc(partner.id)}',this)"><p class="small muted">PNG, JPG, SVG or WEBP; maximum 2 MB. Select a replacement logo before saving.</p><p class="partner-file-error small" id="partner-file-error-${esc(partner.id)}" role="status"></p></div><div class="field"><label for="partner-link-${esc(partner.id)}">Website link (optional)</label><input id="partner-link-${esc(partner.id)}" type="url" placeholder="https://example.org" value="${esc(partner.link||'')}"></div><label class="partner-visibility"><input id="partner-visible-${esc(partner.id)}" type="checkbox" ${partner.visible!==false?'checked':''}> Show this partner publicly</label><div class="partner-admin-actions"><button type="button" class="primary" onclick="savePartner('${esc(partner.id)}')">Save partner</button><button type="button" class="danger" onclick="deletePartner('${esc(partner.id)}')">Delete partner</button></div></article>`).join('');const content=heading('Partners','Manage the logos shown on your Nonprofit website.')+`<div class="notice partner-prototype-note">Browser prototype: partner details are saved to this account in localStorage and logos to IndexedDB on this device. They are not stored in cloud storage or shared across visitors.</div><div class="card partner-settings"><div class="field"><label><input id="partners-enabled" type="checkbox" ${data.partnersEnabled!==false?'checked':''}> Show the partners section on the home page</label></div><div class="field"><label for="partners-home-count">Number of logos on the home page</label><input id="partners-home-count" type="number" min="1" step="1" value="${Number.isSafeInteger(Number(data.partnersHomeCount))&&Number(data.partnersHomeCount)>0?Number(data.partnersHomeCount):4}"></div><button type="button" class="primary" onclick="savePartnerSettings()">Save section settings</button></div><div class="sectionhead partner-list-heading"><h2>Partner logos</h2><button type="button" class="primary" onclick="addPartner()">Add partner</button></div><div id="partner-admin-list">${rows||'<div class="card empty">No partners added yet. Add a partner to show the section on your website.</div>'}</div><p id="partner-admin-status" class="image-status" role="status"></p>`;layout('partners',content);data.partners.forEach(async partner=>{if(!partner.imageKey)return;try{const url=await blobURL(partner.imageKey);partnerPreview(partner.id,url,partner.name||'Partner')}catch(error){const preview=document.getElementById('partner-logo-preview-'+partner.id);if(preview)preview.textContent=error.message||'Saved logo could not be loaded.'}})}
function partnerStatus(message,isError){const status=document.getElementById('partner-admin-status');if(status){status.textContent=message;status.className='image-status'+(isError?' error':'')}}
function validatePartnerLogo(file){const extensions={png:['image/png'],jpg:['image/jpeg'],jpeg:['image/jpeg'],svg:['image/svg+xml'],webp:['image/webp']};const extension=String(file&&file.name||'').split('.').pop().toLowerCase();if(!file||!extensions[extension]||!extensions[extension].includes(file.type))throw new Error('Choose a PNG, JPG, SVG or WEBP image.');if(file.size>2*1024*1024)throw new Error('Partner logos must be 2 MB or smaller.');return file}
function previewPartnerLogo(id,input){const error=document.getElementById('partner-file-error-'+id);if(error)error.textContent='';const file=input.files&&input.files[0];if(!file)return;try{validatePartnerLogo(file);const old=partnerImageDrafts.get(id);if(old)URL.revokeObjectURL(old.url);const draft={file,url:URL.createObjectURL(file)};partnerImageDrafts.set(id,draft);partnerPreview(id,draft.url,document.getElementById('partner-name-'+id)?.value||'Partner')}catch(cause){input.value='';if(error)error.textContent=cause.message;}}
function syncPartnerOrder(partners){partners.forEach((partner,index)=>{partner.order=index})}
function addPartner(){const data=nonprofitPartnersData(),item=window.YourBuilderTemplateData.createRepeatableItem('nonprofit','partners',{name:'',imageKey:'',link:'',visible:true,order:data.partners.length},data.partners);if(!item){partnerStatus('A partner could not be created.',true);return}data.partners.push(item);syncPartnerOrder(data.partners);updateSite(currentSite(),false);managePartners()}
function movePartner(id,direction){const data=nonprofitPartnersData(),index=data.partners.findIndex(partner=>partner.id===id),next=index+Number(direction);if(index<0||next<0||next>=data.partners.length)return;const [partner]=data.partners.splice(index,1);data.partners.splice(next,0,partner);syncPartnerOrder(data.partners);updateSite(currentSite(),false);managePartners()}
async function savePartner(id){const site=currentSite(),data=nonprofitPartnersData(site),partner=data.partners.find(item=>item.id===id);if(!partner)return;const name=(document.getElementById('partner-name-'+id)?.value||'').trim(),link=(document.getElementById('partner-link-'+id)?.value||'').trim(),draft=partnerImageDrafts.get(id);if(!name){partnerStatus('Partner name is required.',true);document.getElementById('partner-name-'+id)?.focus();return}if(!partner.imageKey&&!draft){partnerStatus('Upload a logo before saving this partner.',true);return}if(link){let url;try{url=new URL(link)}catch{partnerStatus('Enter a valid partner website URL.',true);return}if(!['http:','https:'].includes(url.protocol)){partnerStatus('Partner links must use http or https.',true);return}}try{if(draft){const key=backendReady?(await YourBuilderAPI.uploadImage(backendWebsiteId,draft.file)).key:`${state.current}:${site.email}:partner:${id}`;if(!backendReady)await dbPut(key,draft.file);partner.imageKey=key;URL.revokeObjectURL(draft.url);partnerImageDrafts.delete(id)}partner.name=name;partner.link=link;partner.visible=document.getElementById('partner-visible-'+id)?.checked===true;syncPartnerOrder(data.partners);updateSite(site,false);managePartners();partnerStatus('Partner saved.',false)}catch(error){partnerStatus(error.message||'Partner could not be saved.',true)}}
async function deletePartner(id){if(!confirm('Delete this partner and its saved logo?'))return;const site=currentSite(),data=nonprofitPartnersData(site),index=data.partners.findIndex(partner=>partner.id===id);if(index<0)return;const partner=data.partners[index],draft=partnerImageDrafts.get(id);try{if(partner.imageKey&&partner.imageKey.startsWith(`${state.current}:${site.email}:partner:`))await dbDelete(partner.imageKey);if(draft)URL.revokeObjectURL(draft.url);partnerImageDrafts.delete(id);data.partners.splice(index,1);syncPartnerOrder(data.partners);updateSite(site,false);managePartners()}catch(error){partnerStatus(error.message||'Partner could not be deleted.',true)}}
function savePartnerSettings(){const data=nonprofitPartnersData(),count=Number(document.getElementById('partners-home-count')?.value);if(!Number.isSafeInteger(count)||count<1){partnerStatus('Choose a positive whole number of partners to show.',true);return}data.partnersEnabled=document.getElementById('partners-enabled')?.checked===true;data.partnersHomeCount=count;updateSite(currentSite(),false);partnerStatus('Partner section settings saved.',false)}
function nonprofitStatsSection(site=currentSite()){const page=primaryPage(site);page.templateData=page.templateData&&typeof page.templateData==='object'?page.templateData:{};page.templateData.nonprofit=window.YourBuilderTemplateData.normalizeTemplateData('nonprofit',page.templateData.nonprofit);return page.templateData.nonprofit.statsSection}
function statsStatus(message,isError){const status=document.getElementById('stats-admin-status');if(status){status.textContent=message;status.className='image-status'+(isError?' error':'')}}
function readStatsDraft(section){const headingInput=document.getElementById('stats-heading');if(headingInput)section.heading=headingInput.value;const enabledInput=document.getElementById('stats-enabled');if(enabledInput)section.enabled=enabledInput.checked;const current=new Map((Array.isArray(section.stats)?section.stats:[]).map(stat=>[stat.id,stat]));section.stats=Array.from(document.querySelectorAll('.stats-editor-item')).map(row=>{const id=row.dataset.statId,stat=current.get(id)||{id};return{...stat,value:row.querySelector('[data-stat-field="value"]')?.value??'',label:row.querySelector('[data-stat-field="label"]')?.value??''}})}
function manageStats(){const site=currentSite();if(site.design!=='nonprofit')return overview();const section=nonprofitStatsSection(site),stats=Array.isArray(section.stats)?section.stats:[];const rows=stats.map((stat,index)=>`<article class="stats-editor-item" data-stat-id="${esc(stat.id)}"><div class="stats-editor-title"><strong>Statistic ${index+1}</strong><div><button type="button" class="outline" aria-label="Move statistic ${index+1} up" onclick="moveStat('${esc(stat.id)}',-1)" ${index===0?'disabled':''}>?</button><button type="button" class="outline" aria-label="Move statistic ${index+1} down" onclick="moveStat('${esc(stat.id)}',1)" ${index===stats.length-1?'disabled':''}>?</button><button type="button" class="danger" aria-label="Remove statistic ${index+1}" onclick="removeStat('${esc(stat.id)}')">Remove</button></div></div><div class="field"><label for="stats-value-${esc(stat.id)}">Number</label><input id="stats-value-${esc(stat.id)}" type="number" min="0" step="1" data-stat-field="value" value="${esc(stat.value)}" required></div><div class="field"><label for="stats-label-${esc(stat.id)}">Label</label><input id="stats-label-${esc(stat.id)}" type="text" maxlength="120" data-stat-field="label" value="${esc(stat.label)}" required></div></article>`).join('');const content=heading('Stats section','Edit the public statistics shown above your partners.')+'<div class="notice stats-prototype-note">Browser prototype: these settings are saved with this website in this browser. Server-side admin authentication and shared database storage are not configured.</div>'+`<div class="card stats-section-settings"><label class="stats-section-toggle"><input id="stats-enabled" type="checkbox" ${section.enabled!==false?'checked':''}> Show the stats section on the home page</label><div class="field"><label for="stats-heading">Heading</label><input id="stats-heading" type="text" maxlength="160" value="${esc(section.heading)}" required></div></div><div class="stats-editor-list">${rows||'<div class="card empty">No statistics yet. Add one to show it on the website.</div>'}</div><div class="stats-editor-actions"><button type="button" class="outline" onclick="addStat()" ${stats.length>=4?'disabled':''}>Add statistic</button><button type="button" class="primary" onclick="saveStatsSection()">Save stats section</button></div><p id="stats-admin-status" class="image-status" role="status"></p>`;layout('stats',content)}
function addStat(){const section=nonprofitStatsSection();readStatsDraft(section);if(section.stats.length>=4){statsStatus('You can add up to four statistics.',true);return}const stat=window.YourBuilderTemplateData.createRepeatableItem('nonprofit','statsSection.stats',{value:0,label:''},section.stats);if(!stat){statsStatus('A statistic could not be created.',true);return}section.stats.push(stat);manageStats()}
function moveStat(id,direction){const section=nonprofitStatsSection();readStatsDraft(section);const index=section.stats.findIndex(stat=>stat.id===id),next=index+Number(direction);if(index<0||next<0||next>=section.stats.length)return;const[stat]=section.stats.splice(index,1);section.stats.splice(next,0,stat);manageStats()}
function removeStat(id){const section=nonprofitStatsSection();readStatsDraft(section);const index=section.stats.findIndex(stat=>stat.id===id);if(index<0)return;section.stats.splice(index,1);manageStats()}
function saveStatsSection(){const section=nonprofitStatsSection();readStatsDraft(section);const headingValue=String(section.heading||'').trim();if(section.stats.length&&!headingValue){statsStatus('Enter a heading for the stats section.',true);document.getElementById('stats-heading')?.focus();return}if(section.stats.length>4){statsStatus('You can add up to four statistics.',true);return}for(let index=0;index<section.stats.length;index++){const stat=section.stats[index],raw=String(stat.value).trim(),label=String(stat.label||'').trim();if(!/^(0|[1-9]\d*)$/.test(raw)||!Number.isSafeInteger(Number(raw))){statsStatus(`Statistic ${index+1} must be a non-negative whole number.`,true);document.getElementById('stats-value-'+stat.id)?.focus();return}if(!label){statsStatus(`Statistic ${index+1} needs a label.`,true);document.getElementById('stats-label-'+stat.id)?.focus();return}stat.value=Number(raw);stat.label=label}section.heading=headingValue;section.enabled=document.getElementById('stats-enabled')?.checked===true;updateSite(currentSite(),false);statsStatus('Stats section saved.',false)}
function nonprofitVersion(site=currentSite()){return site.templateVariants?.nonprofit==='premium'?'premium':'free'}
async function refreshPremiumSubpagesAccess(){premiumSubpagesAccess=false;premiumSubpagesData=null;premiumSubpagesError=null;const site=currentSite();if(!backendReady||!backendWebsiteId||site.design!=='nonprofit'||nonprofitVersion(site)!=='premium')return false;try{await flushBackendSave();premiumSubpagesData=await YourBuilderAPI.getPremiumSubpages(backendWebsiteId);premiumSubpagesAccess=true;return true}catch(error){premiumSubpagesError=error;if(error.status!==403)console.warn('Premium subpage access could not be checked:',error.message);return false}}
function setNonprofitVersion(version){if(!['free','premium'].includes(version))return;const site=currentSite();site.templateVariants={...(site.templateVariants||{}),nonprofit:version};save();if(version==='premium')void refreshPremiumSubpagesAccess().then(()=>information());else{premiumSubpagesAccess=false;premiumSubpagesData=null}information()}
function information(){
  const site=currentSite(),page=selectedPage(),isNonprofit=site.design==='nonprofit',variant=isNonprofit?nonprofitVersion(site):undefined;
  const commonFields=isNonprofit?'':`<div class="card span8"><div class="field"><label>Site name</label><input id="sitename" value="${esc(site.name)}"></div><div class="field"><label>Tagline</label><input id="tagline" value="${esc(site.tagline||'')}"></div><div class="field"><label>Contact email</label><input id="contactemail" type="email" value="${esc(site.contact||'')}"></div><div class="field"><label>Location</label><input id="location" value="${esc(site.location||'')}"></div><button class="primary" onclick="saveInformation()">Save shared information</button><p id="information-status" class="small image-status" role="status"></p></div>`;
  const versionPicker=isNonprofit?`<div class="card span12"><div class="field"><label for="nonprofit-version">Nonprofit version</label><select id="nonprofit-version" onchange="setNonprofitVersion(this.value)"><option value="free"${variant==='free'?' selected':''}>Free Nonprofit</option><option value="premium"${variant==='premium'?' selected':''}>Premium Nonprofit · development</option></select><p class="small muted">Both versions use the same organization content. Premium adds its own design, homepage video hero, and impact highlights.</p></div></div>`:'';
  const pageSelector=`<div class="card span12"><div class="field"><label for="information-page">Page-specific template content</label><select id="information-page" onchange="setInformationPage(this.value)">${site.pages.map(item=>`<option value="${esc(item.id)}"${item.id===page.id?' selected':''}>${esc(item.name)}</option>`).join('')}</select><p class="small muted">Template content below belongs only to the selected page.</p></div></div>`;
  layout('information',heading('Website information','Shared identity and contact details are separate from each pages content.')+`<div class="grid">${versionPicker}${commonFields}${pageSelector}<div class="${isNonprofit?'span12':'span8'}" id="template-dashboard-root"></div>${isNonprofit&&variant==='premium'?'<div class="span12" id="premium-video-hero-dashboard-root"></div>':''}</div>`);
  const root=document.getElementById('template-dashboard-root');
  if(root&&window.YourBuilderTemplateDashboard&&window.YourBuilderDashboardConfigs&&window.YourBuilderTemplateData){
    page.templateData=page.templateData&&typeof page.templateData==='object'?page.templateData:{};
    const dataId=isNonprofit&&variant==='premium'?'nonprofitPremium':site.design;
    page.templateData[dataId]=window.YourBuilderTemplateData.normalizeTemplateData(site.design,page.templateData[dataId]);
    window.YourBuilderTemplateDashboard.mount(root,{site,configs:window.YourBuilderDashboardConfigs,templateData:window.YourBuilderTemplateData,variant,onSave:value=>updateSite(value,false),onImageResolve:key=>blobURL(key),onImageChange:(path,file,value,index,repeaterPath,itemPath)=>handleTemplateDashboardImage(path,file,value,index,repeaterPath,itemPath),onImageRemove:(key,value)=>removeTemplateDashboardImage(key,value)});
  }
  if(isNonprofit&&variant==='premium'){
    const videoRoot=document.getElementById('premium-video-hero-dashboard-root'),module=window.YourBuilderNonprofitPremiumDashboard,home=primaryPage(site);
    if(videoRoot&&module&&typeof module.mountHomepageVideoHero==='function'){
      home.templateData=home.templateData&&typeof home.templateData==='object'?home.templateData:{};
      const premiumData=home.templateData.nonprofitPremium&&typeof home.templateData.nonprofitPremium==='object'?home.templateData.nonprofitPremium:{};
      const settings=premiumData.homepageVideoHero&&typeof premiumData.homepageVideoHero==='object'?premiumData.homepageVideoHero:{};
      const heroDraft={...settings,heading:settings.heading||home.hero?.title||'',paragraph:settings.paragraph||home.hero?.text||''};
      module.mountHomepageVideoHero(videoRoot,{value:heroDraft,onResolve:key=>blobURL(key),onUpload:file=>uploadPremiumVideo(file,site),onSave:value=>savePremiumVideoHero(value,site)});
    }
  }
}
function setInformationPage(pageId){const s=currentSite();if(!s.pages.some(page=>page.id===pageId))return;s.activePage=pageId;save();information()}
function manageHighlightPage(){
  const module=window.YourBuilderNonprofitPremiumDashboard;
  if(!module||typeof module.mountAppHighlightPage!=='function'){
    layout('highlight',heading('Highlight Page','Customize the Premium Nonprofit hero button and page content.')+'<div class="card"><p class="error">The Highlight Page dashboard could not be loaded. Refresh and try again.</p></div>');
    return;
  }
  layout('highlight',heading('Highlight Page','Customize the Premium Nonprofit hero button and page content.')+'<div class="span12" id="premium-highlight-page-dashboard-root"></div>');
  const root=document.getElementById('premium-highlight-page-dashboard-root');
  if(root)module.mountAppHighlightPage(root);
}
async function uploadPremiumVideo(file,site=currentSite()){
  const allowed=['video/mp4','video/webm'];if(!file||!allowed.includes(file.type))throw new Error('Choose an MP4 or WebM video.');if(file.size<=0||file.size>50*1024*1024)throw new Error('Choose a video smaller than or equal to 50 MB.');
  let key;if(backendReady){if(!YourBuilderAPI.uploadVideo)throw new Error('Video uploads are unavailable. Refresh the app and try again.');key=(await YourBuilderAPI.uploadVideo(backendWebsiteId,file)).key}else{key=`${state.current}:${site.email}:home:premium-video:${id()}`;await dbPut(key,file)}
  const url=await blobURL(key);if(!url)throw new Error('The uploaded video could not be previewed.');return{key,url};
}
async function savePremiumVideoHero(value,site=currentSite()){
  const home=primaryPage(site);home.templateData=home.templateData&&typeof home.templateData==='object'?home.templateData:{};const premiumData=home.templateData.nonprofitPremium&&typeof home.templateData.nonprofitPremium==='object'?home.templateData.nonprofitPremium:{};const previous=premiumData.homepageVideoHero&&typeof premiumData.homepageVideoHero==='object'?premiumData.homepageVideoHero:{};
  premiumData.homepageVideoHero={...previous,videoKey:value.videoKey||'',videoType:value.videoType||'',heading:String(value.heading||''),paragraph:String(value.paragraph||'')};home.templateData.nonprofitPremium=premiumData;site.updated=new Date().toISOString();save();if(backendReady)await flushBackendSave();if(previous.videoKey&&previous.videoKey!==value.videoKey){try{await dbDelete(previous.videoKey)}catch(error){console.warn('The previous Premium hero video could not be removed:',error)}}
}
async function handleTemplateDashboardImage(path,file,site,index,repeaterPath,itemPath){if(!file)return null;const itemPathParts=itemPath?JSON.parse(itemPath):null;let itemId=index==null?null:String(index);if(itemPathParts){const item=window.YourBuilderTemplateDashboard.getPathValue(site,itemPathParts);if(!item)throw new Error("The selected image field is no longer available.");if(item.id)itemId=item.id}const valuePath=itemPathParts?itemPathParts.concat(path.split('.')):path.split('.');let key;if(backendReady){const blob=await prepareImage(file);key=(await YourBuilderAPI.uploadImage(backendWebsiteId,new File([blob],file.name||'image.webp',{type:blob.type}))).key}else{key=path==='site.logo'?`${state.current}:${site.email}:site:logo`:imageKey('template-'+path,itemId);const blob=await prepareImage(file);await dbPut(key,blob)}window.YourBuilderTemplateDashboard.writePathValue(site,valuePath,key);updateSite(site,false);return{key,url:await blobURL(key)}}
async function removeTemplateDashboardImage(key,site){if(backendReady){await dbDelete(key);return}const prefix=String(state.current)+":"+String(site.email)+":";if(!String(key).startsWith(prefix))throw new Error("This image does not belong to the current account.");await dbDelete(key)}
function pages(){
  const s=currentSite(),p=selectedPage();
  const body='<div class="editor-tabs"><button class="'+(editorTab==='content'?'active':'outline')+'" onclick="setEditorTab(\'content\')">Page content</button><button class="'+(editorTab==='footer'?'active':'outline')+'" onclick="setEditorTab(\'footer\')">Shared footer</button></div>'+(editorTab==='footer'?footerEditor():`<div class="page-editor"><div class="card"><div class="sectionhead"><h2>Pages</h2>${hasFeatureAccess(s)?'<button class="primary" onclick="addPage()">Add page</button>':''}</div>${s.pages.map((x,index)=>`<div class="pageitem ${x.id===p.id?'active':''}"><div><b>${esc(x.name)}</b><div class="small muted">${x.id===p.id?'Editing now':'Independent content'}</div></div><div class="page-actions"><button class="outline" onclick="selectPage('${esc(x.id)}')">Edit</button>${hasFeatureAccess(s)?`<button class="outline" aria-label="Move ${esc(x.name)} up" onclick="movePage('${esc(x.id)}',-1)" ${index===0?'disabled':''}>?</button><button class="outline" aria-label="Move ${esc(x.name)} down" onclick="movePage('${esc(x.id)}',1)" ${index===s.pages.length-1?'disabled':''}>?</button>${x.id!=='home'?`<button class="danger" onclick="deletePage('${esc(x.id)}')">Delete</button>`:''}`:''}</div></div>`).join('')}</div><div class="card">${pageEditor(p)}</div></div>`);
  layout('pages',heading('Pages & content','Add, edit, and organize your website pages.')+body);
  if(editorTab==='content')loadEditorImagePreviews();
}
async function handleImageUpload(kind,index,file){if(!file)return;try{setImageStatus('Processing image');const blob=await prepareImage(file);let k;if(backendReady)k=(await YourBuilderAPI.uploadImage(backendWebsiteId,new File([blob],file.name||'image.webp',{type:blob.type}))).key;else{k=imageKey(kind,index);await dbPut(k,blob)}const p=selectedPage();if(kind==='hero'){p.hero.imageKey=k}else if(Number.isInteger(index)){p.sections[index].imageKey=k}save();loadEditorImagePreviews();setImageStatus(backendReady?'Image saved to Supabase.':'Image saved.')}catch(e){setImageStatus(e.message||'Upload failed.','error')}}
let templateRuntimePromise;
function loadTrustedScript(src,globalName){return new Promise((resolve,reject)=>{if(window[globalName])return resolve(window[globalName]);const script=document.createElement('script');script.src=src;script.async=false;script.onload=()=>window[globalName]?resolve(window[globalName]):reject(new Error('Preview support script did not initialize.'));script.onerror=()=>reject(new Error('Preview support script could not be loaded.'));(document.head||document.documentElement).appendChild(script)})}
function getTemplateRuntime(){if(window.YourBuilderTemplateRuntime)return Promise.resolve(window.YourBuilderTemplateRuntime);if(templateRuntimePromise)return templateRuntimePromise;templateRuntimePromise=Promise.all([loadTrustedScript('templates/registry.js','YourBuilderTemplates'),loadTrustedScript('templates/content-normalizer.js','YourBuilderContent'),loadTrustedScript('js/template-runtime.js','YourBuilderTemplateRuntime')]).then(values=>values[2]).catch(error=>{templateRuntimePromise=null;throw error});return templateRuntimePromise}
async function templateImageResolver(key){try{return await blobURL(key)}catch{return null}}
async function siteHTML(){
  const site=JSON.parse(JSON.stringify(currentSite()));
  const premiumNonprofit=site.design==='nonprofit'&&nonprofitVersion(site)==='premium';
  if(premiumNonprofit&&backendReady){
    const allowed=await refreshPremiumSubpagesAccess();
    if(allowed){site.premiumSubpages=premiumSubpagesData.items;site.premiumSubpagesParentPageId=premiumSubpagesData.parentPage?.id||''}
  }
  const runtime=await getTemplateRuntime();
  const options={css:'style.css',javascript:'script.js',baseUrl:new URL('.',window.location.href).href};
  if(premiumNonprofit){
    const preview=await runtime.buildTemplatePreview(site,'nonprofit',templateImageResolver,options);
    return preview.document;
  }
  const result=await runtime.renderWithFallback(site,site.design||'simple',legacySiteHTML,templateImageResolver,options);
  if(result.fallback){console.warn('Template preview fallback used:',result.error?.code||result.error?.message||'unknown error');return result.result}
  return result.document;
}
async function preview(){const s=currentSite(),p=selectedPage();layout('preview',heading('Website preview','This is how visitors see your website.')+'<div><button class="outline" style="margin-bottom:14px" onclick="openPublic()">Open full preview ↗</button></div><div class="preview"><iframe id="siteframe" title="Preview" sandbox="allow-scripts allow-forms allow-same-origin"></iframe></div>');try{const html=await siteHTML();const frame=document.getElementById('siteframe');if(frame)frame.srcdoc=html}catch(e){console.error('Preview generation failed:',e);const frame=document.getElementById('siteframe');if(frame)frame.srcdoc='<p style="padding:20px;color:red">Preview generation failed. Try again.</p>'}}
async function legacySiteHTML(){
  const s=currentSite(),selected=selectedPage(),design=s.design||'simple';
  const isPortfolio=design==='portfolio',isNonprofit=design==='nonprofit';
  const stories=isNonprofit&&nonprofitVersion(s)==='premium'?communityStoriesFor(s).filter(story=>story.published!==false):[],homePageId=s.pages.find(page=>page.name.toLowerCase()==='home')?.id||s.pages[0]?.id;
  const publicContent=window.YourBuilderPublicContent;
  const assetBase=new URL('.',window.location.href).href;
  const slug=value=>String(value||'page').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'page';
  const routes=new Map(),usedRoutes=new Set();
  for(const page of s.pages){let base=page.id===homePageId?'home':slug(page.name),route=base,n=2;while(usedRoutes.has(route)){route=base+'-'+n++;}usedRoutes.add(route);routes.set(page.id,route)}
  const selectedRoute=routes.get(selected.id)||'home';
  const visiblePages=[];
  const pageMarkup=[];
  async function renderPage(page){
    let heroBg='';
    if(page.hero.imageKey){try{heroBg=await blobURL(page.hero.imageKey)}catch{}}
    const sectionRows=[];
    for(let i=0;i<(Array.isArray(page.sections)?page.sections.length:0);i++){
      const sec=page.sections[i];
      if(publicContent&&!publicContent.sectionHasContent(sec))continue;
      let imgHtml='';
      if(sec.imageKey){try{const url=await blobURL(sec.imageKey);if(url)imgHtml='<img class="site-section-image" src="'+url+'" alt="'+esc(sec.title)+'" loading="lazy">'}catch{}}
      const heading=publicContent?publicContent.text(sec.title):sec.title;
      const copy=publicContent?publicContent.text(sec.text):sec.text;
      if(!heading&&!copy&&!imgHtml)continue;
      const textHtml=(heading||copy)?'<div class="section-copy">'+(heading?'<h2>'+esc(heading)+'</h2>':'')+(copy?'<p>'+esc(copy)+'</p>':'')+'</div>':'';
      const reverse=sectionRows.length%2===1,hasImage=Boolean(imgHtml),classes='site-section'+(reverse?' reverse':'')+(hasImage?' has-image':'')+(imgHtml&&!textHtml?' image-only':'');
      sectionRows.push('<section class="'+classes+'">'+(hasImage?(reverse?(textHtml+imgHtml):(imgHtml+textHtml)):textHtml)+'</section>');
      if(page.id===homePageId&&i===1)sectionRows.push(CommunityUpdates.renderCarousel(stories));
    }
    const heroTitle=publicContent?publicContent.text(page.hero.title):page.hero.title;
    const heroText=publicContent?publicContent.text(page.hero.text):page.hero.text;
    const heroButton=publicContent?publicContent.text(page.hero.button):page.hero.button;
    const heroVisible=publicContent?publicContent.heroHasContent({title:heroTitle,text:heroText,image:{url:heroBg}}):Boolean(heroTitle||heroText||heroBg);
    const heroStyle=heroBg?'background-image:url("'+heroBg+'")':'background:#'+(isPortfolio?'1f1f2b':isNonprofit?'effaf4':'f5f7fc');
    const heroCopy=(heroTitle||heroText||heroButton)?'<div>'+ (heroTitle?'<h1>'+esc(heroTitle)+'</h1>':'')+(heroText?'<p>'+esc(heroText)+'</p>':'')+(heroButton?'<a class="cta" href="#contact">'+esc(heroButton)+'</a>':'')+'</div>':'';
    const heroMarkup=heroVisible?'<div class="hero-preview'+(heroBg&&!heroCopy?' image-only':'')+'" style="'+heroStyle+'">'+(heroCopy?heroCopy:'')+'</div>':'';
    const archive=page.id===homePageId?CommunityUpdates.renderArchive(stories):'';
    if(!heroMarkup&&!sectionRows.length&&!archive)return "";
    visiblePages.push(page);
    return'<article class="yb-public-page'+(page.id===selected.id?' is-active':'')+'" data-public-page="'+esc(routes.get(page.id))+'">'+heroMarkup+sectionRows.join('')+archive+'</article>';
  }
  for(const page of s.pages)pageMarkup.push(await renderPage(page));
  const navHtml='<a class="yb-public-brand" href="#home" data-page-route="home">'+esc(s.name)+'</a><button class="yb-menu-toggle" type="button" aria-label="Open menu" aria-controls="yb-public-links"><span></span><span></span><span></span></button><nav class="yb-public-links" id="yb-public-links" aria-label="Main navigation">'+visiblePages.map(page=>{const route=routes.get(page.id);return'<a class="yb-public-page-link'+(route===selectedRoute?' is-current':'')+'" href="#'+esc(route)+'" data-page-route="'+esc(route)+'"'+(route===selectedRoute?' aria-current="page"':'')+'>'+esc(page.name)+'</a>'}).join('')+'</nav>';
  const portfolioExtra=isPortfolio?'.site-section{background:#232635;border-color:#35394a}.site-section:first-of-type{border-top:1px solid #35394a}':'';
  const nonprofitExtra=isNonprofit?'.hero-preview{background:#effaf4}':'';
  const footerText=publicContent?publicContent.text(s.footer.text):s.footer.text;
  const footerEmail=publicContent?publicContent.text(s.footer.email):s.footer.email;
  const footerLocation=publicContent?publicContent.siteText(s.footer.location,s):s.footer.location;
  const footerLinks=visiblePages.map(page=>{const route=routes.get(page.id);return'<a href="#'+esc(route)+'" data-page-route="'+esc(route)+'">'+esc(page.name)+'</a>'}).join('');
  const footerMarkup=[footerText?'<p>'+esc(footerText)+'</p>':'',footerEmail?'<p><a href="mailto:'+esc(footerEmail)+'">'+esc(footerEmail)+'</a></p>':'',footerLocation?'<p>'+esc(footerLocation)+'</p>':'',footerLinks?'<nav aria-label="Footer navigation">'+footerLinks+'</nav>':''].filter(Boolean).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${esc(assetBase)}"><link rel="stylesheet" href="css/community-updates.css"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Lora:wght@400;600;700&family=Oswald:wght@500;600;700&family=Playfair+Display:ital,wght@0,400;0,600;1,600&family=Source+Sans+3:wght@400;600;700&display=swap" rel="stylesheet"><title>${esc(s.name)}</title><style>
    *{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#172033;background:${isPortfolio?'#181a25':'#fff'}}.site{min-height:100vh}
    .yb-public-header{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:28px;padding:18px 8%;background:#fff;border-bottom:1px solid #e6eaf0}.yb-public-brand{color:#172033;text-decoration:none;font-size:20px;font-weight:800;white-space:nowrap}.yb-public-links{display:flex;align-items:center;justify-content:flex-end;gap:20px;flex:1}.yb-public-page-link{color:#475467;text-decoration:none;font-size:14px;font-weight:600}.yb-public-page-link:hover,.yb-public-page-link.is-current{color:#0866b3}.yb-public-page-link.is-current{font-weight:750}.yb-menu-toggle{display:none;width:42px;height:42px;padding:10px;border:1px solid #dce4ed;border-radius:8px;background:#fff}.yb-menu-toggle span{display:block;height:2px;margin:4px 0;background:#172033}
    .yb-public-page{display:none}.yb-public-page.is-active{display:block}.yb-public-page .hero-preview{min-height:320px;padding:48px 8%;display:flex;align-items:center;position:relative;overflow:hidden;background-position:center;background-size:cover;background-repeat:no-repeat;color:#fff}.yb-public-page .hero-preview:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.58),rgba(0,0,0,.08))}.yb-public-page .hero-preview>div{position:relative;max-width:720px}.yb-public-page .hero-preview h1{font-size:clamp(32px,5vw,56px);margin:0 0 12px}.yb-public-page .hero-preview p{line-height:1.7;opacity:.9}.cta{display:inline-block;margin-top:14px;background:#3157d5;color:white;padding:12px 18px;border-radius:8px;text-decoration:none}
    .site-section{display:block;max-width:1160px;min-height:0;margin:64px auto;padding:0;position:relative;background:transparent;border:0}.site-section.has-image{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0;align-items:center;min-height:440px}.site-section-image{display:block;width:100%;height:410px;object-fit:cover;border-radius:0}.section-copy{box-sizing:border-box;min-width:0;width:100%;height:auto;min-height:0;padding:48px;background:#2d8b8b;color:#fff;box-shadow:0 18px 42px rgba(17,45,50,.16);border-radius:0;display:flex;flex-direction:column;justify-content:center;text-align:left;overflow-wrap:anywhere}.site-section.has-image .section-copy{min-height:440px}.site-section .section-copy h2{margin:0;color:#fff;font-family:Lora,Georgia,serif;font-size:32px;font-weight:700;line-height:1.25}.site-section .section-copy h2:after{content:"";display:block;width:48px;height:2px;margin-top:18px;background:#e07060}.site-section .section-copy p{max-width:42ch;margin:22px 0 0;color:#fff!important;font-family:Lora,Georgia,serif;font-size:24px;font-weight:600;line-height:1.7}
    .site-section:not(.has-image){background:transparent}.site-section:not(.has-image) .section-copy{width:100%;min-height:0}.site-section>*{min-width:0}
    footer{padding:28px 8%;background:#111827;color:white;font-size:13px;margin-top:40px;text-align:center}footer a{color:#9cadff;text-decoration:none}
    ${portfolioExtra}${nonprofitExtra}
    @media(max-width:1099px){.site-section{margin:52px auto}.section-copy{padding:32px}.site-section .section-copy p{font-size:18px}.yb-public-header{padding:16px 5%;gap:18px}.yb-public-links{gap:13px}}
    @media(max-width:767px){.yb-public-header{flex-wrap:wrap;justify-content:space-between;padding:12px 18px}.yb-menu-toggle{display:block;margin-left:auto}.yb-public-links{display:none;order:3;flex:0 0 100%;align-items:stretch;gap:0;padding-top:8px}.yb-public-links.is-open{display:flex;flex-direction:column}.yb-public-page-link{padding:11px 4px;border-top:1px solid #edf0f5}.site-section{min-height:0;margin:36px 16px}.site-section.has-image{grid-template-columns:minmax(0,1fr)}.site-section-image{height:280px}.site-section.reverse .site-section-image{order:0}.site-section.reverse .section-copy{order:1}.section-copy{height:auto;min-height:0;padding:32px}.site-section .section-copy p{font-size:16px}}
    </style></head><body><div class="site"><header class="yb-public-header">${navHtml}</header><main id="public-pages">${pageMarkup.join('')}</main>${footerMarkup?'<footer>'+footerMarkup+'</footer>':''}</div><script src="js/community-updates.js"></script><script>
    (function(){const pages=[...document.querySelectorAll('[data-public-page]')],links=[...document.querySelectorAll('[data-page-route]')],menu=document.querySelector('.yb-menu-toggle'),linkList=document.querySelector('.yb-public-links');function activate(route,writeHash){const page=pages.find(item=>item.dataset.publicPage===route);if(!page)return false;pages.forEach(item=>item.classList.toggle('is-active',item===page));links.forEach(link=>{const active=link.dataset.pageRoute===route;link.classList.toggle('is-current',active&&link.classList.contains('yb-public-page-link'));if(link.classList.contains('yb-public-page-link')){if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current')}});if(writeHash&&location.hash!=='#'+route)history.pushState({page:route},'', '#'+route);menu?.setAttribute('aria-expanded','false');linkList?.classList.remove('is-open');if(writeHash)window.scrollTo(0,0);return true}function fromHash(){const route=decodeURIComponent(location.hash.slice(1));if(pages.some(item=>item.dataset.publicPage===route)){activate(route,false);return}const anchor=document.getElementById(route);if(anchor&&anchor.closest('[data-public-page]')){const home=document.querySelector('[data-public-page="home"]');if(home){activate('home',false);requestAnimationFrame(()=>anchor.scrollIntoView())}}}document.addEventListener('click',event=>{const link=event.target.closest('[data-page-route]');if(link){event.preventDefault();activate(link.dataset.pageRoute,true);return}if(event.target.closest('.yb-menu-toggle')){const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));linkList.classList.toggle('is-open',open)}});window.addEventListener('popstate',fromHash);window.addEventListener('hashchange',fromHash);const requested=decodeURIComponent(location.hash.slice(1)),initial=pages.some(item=>item.dataset.publicPage===requested)?requested:'${selectedRoute}';activate(initial,false);CommunityUpdates.mountCarousel(document)})();
    </script></body></html>`;
}
async function loadEditorImagePreviews(){const p=selectedPage();if(p.hero.imageKey){try{const url=await blobURL(p.hero.imageKey);const el=document.getElementById('preview-hero-image-input');if(el)el.style.backgroundImage='url('+url+')',el.textContent=''}catch{}}
p.sections.forEach(async(x,i)=>{if(x.imageKey){try{const url=await blobURL(x.imageKey),el=document.getElementById('preview-section-image-input-'+i);if(el)el.style.backgroundImage='url('+url+')',el.textContent=''}catch{}}})}
function setImageStatus(msg,type){const el=document.getElementById('image-status');if(el)el.textContent=msg,el.className='image-status'+(type==='error'?' error':'')}
async function removeImage(kind,index){if(!confirm('Remove this image?'))return;const p=selectedPage(),k=kind==='hero'?p.hero.imageKey:p.sections[index]?.imageKey;try{await dbDelete(k)}catch(error){pages();setImageStatus(error.message||'Image could not be removed.','error');return}if(kind==='hero'){p.hero.imageKey=''}else if(Number.isInteger(index)){p.sections[index].imageKey=''}imageStatus='Image removed.';save();pages();loadEditorImagePreviews()}
function footerEditor(){const s=currentSite();return`<div class="card"><div class="field"><label>Footer text</label><input id="footer-text" value="${esc(s.footer.text)}"></div><div class="field"><label>Footer email</label><input id="footer-email" value="${esc(s.footer.email)}"></div><div class="field"><label>Footer location</label><input id="footer-location" value="${esc(s.footer.location)}"></div><button class="primary" onclick="saveFooter()">Save footer</button></div>`}
function saveFooter(){const s=currentSite();s.footer.text=document.getElementById('footer-text')?.value||'';s.footer.email=document.getElementById('footer-email')?.value||'';s.footer.location=document.getElementById('footer-location')?.value||'';updateSite({footer:s.footer})}
function setEditorTab(tab){editorTab=tab;pages()}
function pageEditor(p){return`<p id="image-status" class="image-status">${esc(imageStatus)}</p><div class="sectionhead"><h2>${esc(p.name)} settings</h2><button class="primary" onclick="savePageContent()">Save page</button></div><div class="field"><label for="page-name">Page name</label><input id="page-name" value="${esc(p.name)}" ${p.id==='home'?'disabled':''}></div><div class="field"><label for="hero-title">Hero heading</label><input id="hero-title" value="${esc(p.hero.title)}"></div><div class="field"><label for="hero-text">Hero description</label><textarea id="hero-text">${esc(p.hero.text)}</textarea></div><div class="field"><label for="hero-button">Hero button text</label><input id="hero-button" value="${esc(p.hero.button)}"></div>${imageUpload('hero',null,p.hero.imageKey,'Hero Background Image')}<div class="section-editor section-list"><div class="sectionhead"><h3>Content sections</h3><span class="small muted">Image and text alternate in the preview.</span></div>${p.sections.map((x,i)=>`<section class="section-editor section-card" aria-labelledby="section-heading-${i}"><div class="sectionhead"><h3 id="section-heading-${i}">Section ${i+1}</h3><button class="soft" type="button" onclick="saveSectionContent(${i})">Save section</button></div><div class="field"><label for="section-title-${i}">Heading</label><input id="section-title-${i}" value="${esc(x.title)}"></div><div class="field paragraph-field"><label for="section-text-${i}">Paragraph <span class="muted">(maximum 250 words)</span></label><textarea id="section-text-${i}" data-section-index="${i}" data-saved-word-count="${countSectionWords(x.text)}" onfocus="rememberSectionParagraph(this)" oninput="handleSectionParagraphInput(this,event)">${esc(x.text)}</textarea><div class="word-counter"  aria-live="polite">${countSectionWords(x.text)} / 250 words</div><p class="word-limit-message" id="section-word-message-${i}" role="status">${esc(countSectionWords(x.text)>MAX_SECTION_WORDS?`This saved paragraph has ${countSectionWords(x.text)} words. It is preserved; saving a shorter version will ask before trimming it.`:countSectionWords(x.text)===MAX_SECTION_WORDS?'Maximum 250 words allowed':'' )}</p></div>${imageUpload('section',i,x.imageKey,'Section image')}<p class="small muted" id="section-save-status-${i}" aria-live="polite"></p></section>`).join('')}</div>`}
function imageUpload(kind,index,key,label){const inputId=kind==='hero'?'hero-image-input':`section-image-input-${index}`;return`<div class="upload-box"><label><b>${label}</b></label><div id="preview-${inputId}" class="upload-preview">No image selected</div><div class="upload-controls"><input id="${inputId}" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onchange="handleImageUpload('${kind}',${index===null?'null':index},this.files[0])">${key?`<button class="danger" type="button" onclick="removeImage('${kind}',${index===null?'null':index})">Remove</button>`:''}</div><p class="upload-help">PNG, JPEG, WebP or GIF; maximum 10 MB. Images are compressed and stored in IndexedDB.</p></div>`}
function selectPage(pageId){const s=currentSite();if(!s.pages.some(p=>p.id===pageId))return;s.activePage=pageId;imageStatus='';save();pages();loadEditorImagePreviews()}
function movePage(pageId,direction){const s=currentSite();if(!hasFeatureAccess(s))return;const index=s.pages.findIndex(page=>page.id===pageId),next=index+Number(direction);if(index<0||next<0||next>=s.pages.length)return;const[page]=s.pages.splice(index,1);s.pages.splice(next,0,page);save();pages()}
function addPage(){const s=currentSite();if(!hasFeatureAccess(s))return alert('Page management is currently unavailable for this plan.');const n=s.pages.length+1,p=defaultPage('Page '+n,id());s.pages.push(p);s.activePage=p.id;save();pages()}
function deletePage(pageId){const s=currentSite();if(!hasFeatureAccess(s)||pageId==='home')return;if(!confirm('Delete this page?'))return;s.pages=s.pages.filter(p=>p.id!==pageId);s.activePage=s.pages[0].id;save();pages()}
function saveSectionContent(index){const paragraphs=validatedSectionParagraphs([index]);if(!paragraphs)return;const site=currentSite(),page=site.pages.find(item=>item.id===site.activePage)||site.pages[0],section=page?.sections[index];if(!section)return;section.title=document.getElementById('section-title-'+index)?.value||'';section.text=paragraphs[0];site.updated=new Date().toISOString();save();const status=document.getElementById('section-save-status-'+index);if(status)status.textContent=countSectionWords(paragraphs[0])===MAX_SECTION_WORDS?'Section saved. Paragraph is 50 words.':'Section saved.'}
function savePageContent(){const p=selectedPage(),name=(document.getElementById('page-name')?.value||p.name).trim();if(!name){setImageStatus('Page name is required.','error');document.getElementById('page-name')?.focus();return}const paragraphs=validatedSectionParagraphs(p.sections.map((_,i)=>i));if(!paragraphs)return;p.name=name;p.hero={...p.hero,title:document.getElementById('hero-title')?.value||'',text:document.getElementById('hero-text')?.value||'',button:document.getElementById('hero-button')?.value||''};p.sections=p.sections.map((x,i)=>({...x,title:document.getElementById('section-title-'+i)?.value||'',text:paragraphs[i]}));save();pages();loadEditorImagePreviews()}

function saveInformation(){const s=currentSite(),contact=(document.getElementById('contactemail')?.value||'').trim(),status=document.getElementById('information-status');if(contact&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)){if(status){status.textContent='Enter a valid contact email address.';status.className='small image-status error'}document.getElementById('contactemail')?.focus();return}if(status){status.textContent='';status.className='small image-status'}s.name=(document.getElementById('sitename')?.value||'').trim()||s.name;s.tagline=(document.getElementById('tagline')?.value||'').trim()||'';s.contact=contact;s.location=(document.getElementById('location')?.value||'').trim()||'';updateSite({pages:s.pages})}
let templateRegistryPromise;
function getTemplateRegistry(){if(window.YourBuilderTemplates)return Promise.resolve(window.YourBuilderTemplates);if(typeof require==='function'){try{return Promise.resolve(require('../templates/registry.js'))}catch{}}if(templateRegistryPromise)return templateRegistryPromise;templateRegistryPromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='templates/registry.js';script.async=true;script.onload=()=>window.YourBuilderTemplates?resolve(window.YourBuilderTemplates):reject(new Error('Template registry is invalid.'));script.onerror=()=>reject(new Error('Template registry could not be loaded.'));document.head.appendChild(script)}).catch(error=>{templateRegistryPromise=null;throw error});return templateRegistryPromise}
function galleryCard(template,selected,isPremium,selectedNonprofitVersion){const locked=!template.access||!((template.access==='free')||isPremium),isSelected=selected===template.id&&(template.id!=='nonprofit'||selectedNonprofitVersion!=='premium'),name=template.id==='nonprofit'?'Free Nonprofit':template.name;const fallback='<div class="gallery-placeholder" aria-hidden="true"'+(template.previewImagePath?' hidden':'')+'><span>'+esc(name.charAt(0))+'</span></div>';const preview=template.previewImagePath?'<img class="gallery-preview-image" src="'+esc(template.previewImagePath)+'" alt="'+esc(name)+' preview" loading="lazy" decoding="async" width="1200" height="760" onerror="this.hidden=true;this.nextElementSibling.hidden=false">'+fallback:fallback;return'<article class="gallery-card'+(isSelected?' selected':'')+(locked?' locked':'')+'">'+preview+'<div class="gallery-card-body"><div class="gallery-card-heading"><h2>'+esc(name)+'</h2><span class="pill '+(template.access==='free'?'green':'purple')+'">'+(template.access==='free'?'FREE':'PREMIUM')+'</span></div><p>'+esc(template.description)+'</p><button class="'+(locked?'outline':'primary')+'" onclick="'+(locked?'show(\'plans\')':'selectDesign(\''+esc(template.id)+'\')')+'">'+(locked?'Upgrade to select':isSelected?'Selected':'Use this template')+'</button></div></article>'}
function premiumNonprofitCard(template,site){const selected=site.design==='nonprofit'&&nonprofitVersion(site)==='premium',previewPath='templates/nonprofit/premium/preview.svg',fallback='<div class="gallery-placeholder premium-nonprofit-placeholder" aria-hidden="true"><span>?</span></div>',preview=previewPath?'<img class="gallery-preview-image" src="'+esc(previewPath)+'" alt="Premium Nonprofit preview" loading="lazy" decoding="async" width="1200" height="760" onerror="this.hidden=true;this.nextElementSibling.hidden=false">'+fallback:fallback;return'<article class="gallery-card premium-nonprofit-card'+(selected?' selected':'')+'">'+preview+'<div class="gallery-card-body"><div class="gallery-card-heading"><h2>Premium Nonprofit</h2><span class="pill purple">PREMIUM · DEVELOPMENT</span></div><p>Open the independent Premium Nonprofit dashboard, including its homepage video hero settings.</p><button class="primary" type="button" onclick="selectPremiumNonprofit()">'+(selected?'Open Premium dashboard':'Use Premium Nonprofit')+'</button></div></article>'}
function selectPremiumNonprofit(){const site=currentSite();updateSite({design:'nonprofit',templateVariants:{...(site.templateVariants||{}),nonprofit:'premium'}},false);void refreshPremiumSubpagesAccess().then(()=>information());information();return true}
function design(){const site=currentSite();layout('design',heading('Choose a template','All templates are available during development. Choose Premium Nonprofit to open its dedicated dashboard.')+'<div id="template-gallery-loading" class="card gallery-loading">Loading templates</div>');getTemplateRegistry().then(registry=>{const templates=registry.getAllTemplates();const isPremium=String(site.plan||'').toLowerCase()==='premium';const cards=templates.map(template=>galleryCard(template,site.design,isPremium,nonprofitVersion(site))).join('');const nonprofit=templates.find(template=>template.id==='nonprofit');const premiumCard=nonprofit?premiumNonprofitCard(nonprofit,site):'';const root=document.getElementById('template-gallery-loading');if(root)root.outerHTML='<div class="gallery-intro"><span class="muted">Free templates and Premium Nonprofit are available during development.</span></div><div class="template-gallery" aria-label="YourBuilder templates">'+premiumCard+cards+'</div>'}).catch(error=>{const root=document.getElementById('template-gallery-loading');if(root)root.innerHTML='<strong>Templates unavailable.</strong><p class="muted">'+esc(error.message)+'</p>'})}
function selectDesign(id){const site=currentSite();return getTemplateRegistry().then(registry=>{const template=registry.getTemplateById(id);if(!template||template.status!=='active')throw new Error('Invalid template selection.');if(!registry.canAccessTemplate(id,site.plan))throw new Error('This template requires Premium.');const patch={design:template.id};if(template.id==='nonprofit')patch.templateVariants={...(site.templateVariants||{}),nonprofit:'free'};updateSite(patch)}).catch(error=>{if(error.message==='This template requires Premium.')show('plans');else alert(error.message);return false})}
function authView(){document.getElementById("app").innerHTML=`<div class="auth"><div class="authcard"><div class="logo">Your<span>Builder</span></div><p class="muted">Create an account or sign in to manage your website.</p><div class="notice">Your account and dashboard data are saved to Supabase.</div><div class="field"><label>Email address</label><input id="email" type="email" autocomplete="email" placeholder="you@example.com"></div><div class="field"><label>Password</label><input id="password" type="password" autocomplete="current-password" placeholder="At least 8 characters"></div><div class="row"><button class="primary" onclick="login()">Log in</button><button class="outline" onclick="signup()">Create account</button></div><p id="authmsg" class="small muted"></p></div></div>`}
function authValues(){return{email:(document.getElementById("email")?.value||"").trim().toLowerCase(),password:document.getElementById("password")?.value||""}}
function authMessage(message){const el=document.getElementById("authmsg");if(el)el.textContent=message}
function signup(){
  const{email,password}=authValues();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return authMessage("Enter a valid email address.");
  if(legacyTestContext()){if(password.length<4)return authMessage("Password must contain at least 4 characters.");if(state.users.some(user=>user.email===email))return authMessage("Account exists. Log in instead.");state.users.push({email,password});state.sites[email]=defaultSite(email);state.current=email;save();render();return}
  if(!window.YourBuilderAPI)return authMessage('Supabase client did not load. Refresh the page and try again.');
  if(new TextEncoder().encode(password).length<8)return authMessage("Password must contain at least 8 characters.");
  authMessage('Creating your Supabase account');
  return(async()=>{try{const result=await YourBuilderAPI.register(email,password);await openBackendDashboard(result.user,state.sites[email]||null)}catch(error){authMessage(error.message||'Account creation failed.')}})();
}
function login(){
  const{email,password}=authValues();
  if(legacyTestContext()){const user=state.users.find(item=>item.email===email&&item.password===password);if(!user)return authMessage("Email or password is incorrect.");state.current=email;state.sites[email]=normalizeSite(state.sites[email]||defaultSite(email));save();render();return}
  if(!window.YourBuilderAPI)return authMessage('Supabase client did not load. Refresh the page and try again.');
  if(!email||!password)return authMessage('Enter your email and password.');
  authMessage('Signing in');
  return(async()=>{try{const result=await YourBuilderAPI.login(email,password);await openBackendDashboard(result.user,state.sites[email]||null)}catch(error){const legacy=state.users.find(user=>user.email===email&&user.password===password);if(error.status===401&&legacy){try{const result=await YourBuilderAPI.register(email,password);await openBackendDashboard(result.user,state.sites[email]||null);return}catch(registerError){if(registerError.status===409)return authMessage('This email already has a YourBuilder account. Sign in using its account password.');return authMessage(registerError.message||'Legacy account migration failed.')}}authMessage(error.status===401?'Email or password is incorrect. If you are new, choose Create account.':error.message||'Email or password is incorrect.')}})();
}
function logout(){if(!backendReady){premiumSubpagesAccess=false;premiumSubpagesData=null;state.current=null;save();render();return}return(async()=>{try{await flushBackendSave();await YourBuilderAPI.logout()}catch(error){alert(`Could not safely sign out: ${error.message}`);return}backendReady=false;backendUser=null;backendWebsiteId=null;backendPendingSnapshot=null;premiumSubpagesAccess=false;premiumSubpagesData=null;state.current=null;state.users=[];save();render()})()}
function nav(){const site=currentSite(),items=[['overview','Overview'],['information','My Website'],['pages','Website Editor'],['design','Website Designs'],['preview','Preview website'],['backup','Backup website data']];if(site.design==='nonprofit'&&nonprofitVersion(site)==='free')items.push(['stats','Stats section'],['partners','Partners']);if(site.design==='nonprofit'&&nonprofitVersion(site)==='premium')items.push(['stories','Community Updates']);if(site.design==='nonprofit'&&nonprofitVersion(site)==='premium')items.push(['subpages','Manage Subpages'],['highlight','Programs']);items.push(['plans','Subscription & access']);const icons={overview:'◫',information:'⌂',pages:'✎',design:'◇',preview:'◉',backup:'⇩',stats:'▤',partners:'♧',stories:'▧',subpages:'☷',highlight:'✦',plans:'◎'};return items.map(([key,label])=>`<button class="nav ${window.view===key?'active':''}" aria-current="${window.view===key?'page':'false'}" onclick="show('${key}');closeDashboardNav()"><span class="nav-icon" aria-hidden="true">${icons[key]}</span><span>${label}</span></button>`).join('')}
function toggleDashboardNav(){const shell=document.getElementById('dashboard-shell');if(!shell)return;const isOpen=shell.classList.toggle('nav-open');document.querySelector('.mobile-nav-toggle')?.setAttribute('aria-expanded',String(isOpen))}
function closeDashboardNav(){document.getElementById('dashboard-shell')?.classList.remove('nav-open');document.querySelector('.mobile-nav-toggle')?.setAttribute('aria-expanded','false')}
function clearWorkspaceVideoSequence(){if(workspaceVideoCleanup){workspaceVideoCleanup();workspaceVideoCleanup=null}}
function setupWorkspaceVideoSequence(root){
  if(!root||typeof root.querySelector!=='function')return;
  const video=root.querySelector('.overview-workspace-video');
  const source=video?.querySelector('source');
  const secondUrl=video?.dataset.secondSrc;
  if(!video||!source||!secondUrl)return;
  const firstUrl=source.getAttribute('src');
  let timer=null,switched=false,secondActive=false,restoreListener=null;
  const startSequence=()=>{
    if(switched||timer!==null)return;
    timer=setTimeout(()=>{
      timer=null;
      if(!video.isConnected||switched)return;firstPlaybackPosition=Number.isFinite(video.currentTime)?video.currentTime:0;
      switched=true;
      secondActive=true;
      video.classList.add('is-switching-video');
      source.src=secondUrl;
      source.type='video/mp4';
      video.load();
      const playback=video.play();
      if(playback&&typeof playback.catch==='function')playback.catch(restoreFirstVideo);
    },5000);
  };
  const finishSwitch=()=>video.classList.remove('is-switching-video');
  const restoreFirstVideo=()=>{
    if(!secondActive)return;
    secondActive=false;
    source.src=firstUrl;
    source.type='video/mp4';
    restoreListener=()=>{
      video.removeEventListener('canplay',restoreListener);
      restoreListener=null;
      finishSwitch();
      video.currentTime=firstPlaybackPosition;
      video.play().catch(()=>{});
    };
    video.addEventListener('canplay',restoreListener);
    video.load();
  };
  let firstPlaybackPosition=0;
  const handlePlaying=()=>{
    if(secondActive){finishSwitch();return}
    startSequence();
  };
  const handleError=()=>{if(secondActive)restoreFirstVideo()};
  video.addEventListener('playing',handlePlaying);
  video.addEventListener('error',handleError);
  if(!video.paused&&!video.ended)startSequence();
  workspaceVideoCleanup=()=>{
    if(timer!==null)clearTimeout(timer);
    video.removeEventListener('playing',handlePlaying);
    video.removeEventListener('error',handleError);
    if(restoreListener)video.removeEventListener('canplay',restoreListener);
    video.classList.remove('is-switching-video');
  };
}
function workspaceBackground(content){const bannerMedia=`<video class="overview-workspace-video" data-second-src="${esc(window.YB_SECOND_WORKSPACE_VIDEO_URL||"")}" autoplay muted loop playsinline aria-hidden="true" tabindex="-1"><source src="${esc(window.YB_WORKSPACE_VIDEO_URL||"/assets/community/8632485-uhd_2160_3840_25fps.mp4")}" type="video/mp4"></video><div class="overview-workspace-overlay" aria-hidden="true"></div>`;return `<div class="overview-workspace"><div class="overview-workspace-content">${content.replace('<section class="overview-hero">',`<section class="overview-hero">${bannerMedia}`)}</div></div>`}
function layout(active,content){clearWorkspaceVideoSequence();clearPlatformUserCountPolling();const appRoot=document.getElementById("app");if(active==="overview")content=workspaceBackground(content);if(active!=='partners'&&partnerImageDrafts.size){partnerImageDrafts.forEach(draft=>URL.revokeObjectURL(draft.url));partnerImageDrafts.clear()}window.view=active;const site=currentSite(),titles={overview:'Overview',information:'My Website',design:'Website Designs',pages:'Website Editor',preview:'Website preview',backup:'Backup website data',stats:'Stats section',partners:'Partners',stories:'Community Updates',subpages:'Manage Subpages',highlight:'Programs',plans:'Subscription & access'};appRoot.innerHTML=`<div class="dashboard-top"><button class="mobile-nav-toggle" type="button" aria-label="Toggle navigation" aria-expanded="false" onclick="toggleDashboardNav()"><span></span><span></span><span></span></button><a class="brand-logo" href="#" onclick="show('overview');return false" aria-label="YourBuilder home"><img class="yourbuilder-logo-asset" src="${window.YB_YOURBUILDER_LOGO_URL}" alt="YourBuilder. Build, Create, Grow"></a><div class="topbar-context"><span class="topbar-eyebrow">WORKSPACE</span><strong>${esc(titles[active]||'Dashboard')}</strong></div><div class="topbar-account"><span class="save-indicator" id="backend-save-status" aria-live="polite"><i></i>${esc(backendSaveStatus||'Changes saved')}</span><span class="profile-avatar">${esc(site.email[0]?.toUpperCase()||'U')}</span><span class="profile-email">${esc(site.email)}</span><button class="outline logout-button" onclick="logout()">Log out</button></div></div><div class="dashboard-shell" id="dashboard-shell"><div class="nav-scrim" onclick="closeDashboardNav()"></div><aside class="side"><div class="workspace-card"><div class="workspace-card-top"><span class="workspace-mark">${esc((site.name||'W').trim().slice(0,1).toUpperCase())}</span><span class="workspace-label">YOUR WEBSITE</span><span class="workspace-status"><i></i>Active</span></div><strong>${esc(site.name)}</strong><span class="workspace-url">${esc(site.design||'simple')} template</span></div><div class="navlabel">WORKSPACE</div>${nav()}<div class="sidebar-bottom"><span class="sidebar-plan-label">CURRENT PLAN</span><strong>${esc(String(site.plan||'free').replace(/^./,c=>c.toUpperCase()))} plan</strong><button class="plan-link" onclick="show('plans');closeDashboardNav()">View plan details <span aria-hidden="true">↗</span></button></div></aside><main class="main">${content}</main></div>`;observeDashboardReveals(appRoot);if(active==="overview"){setupWorkspaceVideoSequence(appRoot);setupPlatformUserCount(appRoot)}}
function show(page){if(!state.current)return authView();if(page==='overview')return overview();if(page==='information')return information();if(page==='design')return design();if(page==='pages')return pages();if(page==='preview')return preview();if(page==='backup')return migrationBackup();if(page==='stats'&&nonprofitVersion()==='free')return manageStats();if(page==='partners'&&nonprofitVersion()==='free')return managePartners();if(page==='stories'&&currentSite().design==='nonprofit'&&nonprofitVersion()==='premium')return manageCommunityStories();if(page==='subpages'&&currentSite().design==='nonprofit'&&nonprofitVersion()==='premium')return manageSubpages();if(page==='highlight'&&currentSite().design==='nonprofit'&&nonprofitVersion()==='premium')return manageHighlightPage();if(page==='plans')return plans();overview()}
function heading(title,sub){return`<div class="welcome"><div><h1 style="margin:0 0 6px;font-size:27px">${title}</h1><div class="muted">${sub}</div></div></div>`}
function overview(){const s=currentSite(),sections=(s.pages||[]).reduce((total,page)=>total+(Array.isArray(page.sections)?page.sections.length:0),0),updated=s.updated?new Date(s.updated):null,updatedLabel=updated&&!Number.isNaN(updated.getTime())?updated.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):'Not available',templateLabel=String(s.design||'').replace(/[-_]/g,' ').replace(/\b\w/g,c=>c.toUpperCase())||'Not selected';layout('overview',`<section class="overview-hero"><div><div class="eyebrow"><span class="eyebrow-dot"></span> WEBSITE WORKSPACE</div><h1>Welcome to Your Workspace!</h1><p>Your vision. Your website. Your digital presence. Everything you need to build, manage, and grow your online world starts here.</p></div><button class="primary" onclick="show('preview')"><span aria-hidden="true">↗</span> Preview website</button></section><div class="overview-metrics"><article class="metric-card"><div class="metric-card-top"><span class="metric-icon violet"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg></span><span class="metric-overline">WEBSITE</span></div><strong class="metric-value metric-name">${esc(s.name||'Untitled website')}</strong><span class="metric-caption">Your website name</span></article><article class="metric-card"><div class="metric-card-top"><span class="metric-icon blue"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg></span><span class="metric-overline">PAGES</span></div><strong class="metric-value">${(s.pages||[]).length}</strong><span class="metric-caption">Saved website pages</span></article><article class="metric-card"><div class="metric-card-top"><span class="metric-icon rose"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/></svg></span><span class="metric-overline">TEMPLATE</span></div><strong class="metric-value metric-name">${esc(templateLabel)}</strong><span class="metric-caption">Selected design</span></article><article class="metric-card"><div class="metric-card-top"><span class="metric-icon gold"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 8 4 4 3-7 3 7 4-4-1.5 11h-11z"/><path d="M8 21h8"/></svg></span><span class="metric-overline">PLAN</span></div><strong class="metric-value metric-name">${esc(String(s.plan||'free').replace(/^./,c=>c.toUpperCase()))}</strong><span class="metric-caption">Current saved plan</span></article><article class="metric-card"><div class="metric-card-top"><span class="metric-icon blue"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg></span><span class="metric-overline">PLATFORM USERS</span></div><strong class="metric-value" data-platform-user-count aria-live="polite">—</strong><span class="metric-caption">Registered accounts</span></article></div><div class="overview-lower"><section class="workspace-panel"><div class="panel-heading"><div><span class="panel-kicker">GET THINGS DONE</span><h2>Website management</h2></div><button class="text-link" onclick="show('information')">Website settings <span aria-hidden="true">→</span></button></div><p class="panel-description">Everything you need to build and maintain your online presence.</p><div class="shortcut-list"><button class="shortcut-row" onclick="show('pages')"><span class="shortcut-icon">✎</span><span><strong>Edit website pages</strong><small>Update your page content, hero, and sections</small></span><span class="shortcut-arrow">→</span></button><button class="shortcut-row" onclick="show('design')"><span class="shortcut-icon">◇</span><span><strong>Browse website designs</strong><small>Explore available templates for your website</small></span><span class="shortcut-arrow">→</span></button><button class="shortcut-row" onclick="show('information')"><span class="shortcut-icon">⚙</span><span><strong>Update website information</strong><small>Manage contact details and template settings</small></span><span class="shortcut-arrow">→</span></button></div></section><aside class="overview-side"><section class="detail-panel"><div class="panel-heading"><div><span class="panel-kicker">AT A GLANCE</span><h2>Website details</h2></div><span class="detail-status"><i></i> Workspace</span></div><div class="detail-row"><span>Content sections</span><strong>${sections}</strong></div><div class="detail-row"><span>Current template</span><strong>${esc(templateLabel)}</strong></div><div class="detail-row"><span>Last updated</span><strong>${esc(updatedLabel)}</strong></div><div class="detail-row"><span>Publishing status</span><strong class="muted">Not provided</strong></div></section><section class="save-panel"><span class="save-panel-icon">✓</span><div><strong>Changes are saved automatically</strong><p>${esc(backendReady?'Your website is connected to your account.':'Your changes are saved in this browser.')}</p></div></section></aside></div>`)}


function plans(){const s=currentSite();layout('plans',heading('Development access','Every currently implemented feature is available during development.')+`<div class="card"><span class="pill green">ALL FEATURES FREE</span><h2>No upgrade required</h2><p class="muted">All ten templates, page management, editing tools, image uploads, and previews are available at no cost.</p><p class="muted small">Your saved plan value (${esc(s.plan)}) and subscription data are retained. The plan-based access checks remain in place for a future subscription launch.</p></div>`)}
function migrationBackup(){layout('backup',heading('Back up website data','Download a recovery copy of your Supabase website and its images.')+`<div class="card"><h2>Download a website backup</h2><p class="muted">The backup contains this websites content, pages, stable IDs, template-specific information, and saved images. It does not include your Supabase account or password.</p><button id="backup-download" class="primary" onclick="exportLegacyBackup()">Download backup</button><p id="backup-status" class="image-status" role="status" aria-live="polite"></p></div>`)}
async function buildLegacyBackupData(sourceSite=currentSite()){
  const site=JSON.parse(JSON.stringify(sourceSite));
  delete site.email;
  const imageKeys=new Set(),imagePrefix=`${state.current}:${sourceSite.email}:`;
  function findImageKeys(value){
    if(typeof value==='string'){if(value.startsWith(imagePrefix)||(typeof YourBuilderAPI!=='undefined'&&YourBuilderAPI.mediaUrl(value)))imageKeys.add(value);return}
    if(Array.isArray(value)){value.forEach(findImageKeys);return}
    if(value&&typeof value==='object')Object.values(value).forEach(findImageKeys);
  }
  findImageKeys(site);
  const imageKeyMap=new Map(Array.from(imageKeys,(key,index)=>[key,`legacy-image-${index+1}`]));
  function replaceImageKeys(value){
    if(Array.isArray(value)){value.forEach((item,index)=>{value[index]=replaceImageKeys(item)});return value}
    if(value&&typeof value==='object'){Object.keys(value).forEach(key=>{value[key]=replaceImageKeys(value[key])});return value}
    return typeof value==='string'&&imageKeyMap.has(value)?imageKeyMap.get(value):value;
  }
  replaceImageKeys(site);
  const images=[];
  for(const [key,backupKey] of imageKeyMap){
    let blob;
    const remoteUrl=typeof YourBuilderAPI!=='undefined'?YourBuilderAPI.mediaUrl(key):'';
    if(remoteUrl){const response=await fetch(remoteUrl,{credentials:'include'});if(!response.ok)throw new Error('A saved Supabase image could not be read. No backup was downloaded.');blob=await response.blob()}
    else blob=await dbGet(key);
    if(!blob)throw new Error('A referenced image is missing from this browser. No data was migrated.');
    images.push({key:backupKey,contentType:blob.type||'application/octet-stream',size:blob.size,dataUrl:await blobDataUrl(blob)});
  }
  const fingerprint=JSON.stringify({website:site,images});
  let backupId;
  if(window.crypto?.subtle&&typeof TextEncoder!=='undefined'){
    const digest=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprint));
    backupId='legacy-'+Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  }else{
    let first=2166136261,second=2246822519;
    for(let index=0;index<fingerprint.length;index++){const code=fingerprint.charCodeAt(index);first=Math.imul(first^code,16777619);second=Math.imul(second^code,3266489917)}
    backupId=`legacy-${(first>>>0).toString(16).padStart(8,'0')}${(second>>>0).toString(16).padStart(8,'0')}`;
  }
  return{format:'yourbuilder-legacy-backup',version:1,backupId,exportedAt:new Date().toISOString(),website:site,images};
}
async function exportLegacyBackup(){
  const button=document.getElementById('backup-download'),status=document.getElementById('backup-status');
  if(button)button.disabled=true;
  if(status)status.textContent='Preparing a backup';
  try{
    const backup=await buildLegacyBackupData(),site=backup.website,images=backup.images;
    const blob=new Blob([JSON.stringify(backup)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    const safeName=String(site.name||'website').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'').slice(0,60)||'website';
    link.href=url;link.download=`yourbuilder-${safeName}-backup.json`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    if(status)status.textContent=`Backup downloaded. It contains ${site.pages.length} page(s) and ${images.length} image(s).`;
  }catch(error){
    if(status)status.textContent=error.message||'The backup could not be created.';
    console.error('Website backup failed:',error);
  }finally{if(button)button.disabled=false}
}
async function openPublic(){
  const tab=window.open('about:blank','_blank');
  if(!tab){alert('Allow pop-ups to open the full preview.');return}
  try{
    const html=await siteHTML();
    if(tab.closed)return;
    tab.document.open();
    tab.document.write(html);
    tab.document.close();
  }catch(error){
    console.error('Full preview generation failed:',error);
    tab.close();
    alert('The preview could not be opened.');
  }
}
function render(){if((backendReady||legacyTestContext())&&state.current&&state.sites[state.current])overview();else authView()}
window.addEventListener('message',event=>{if(event.data?.type==='navigate'&&state.current){const s=currentSite();if(s.pages.some(p=>p.id===event.data.pageId)){s.activePage=event.data.pageId;save();preview()}}});
async function bootBackendSession(){state.current=null;authView();authMessage('Checking Supabase session');try{const result=await YourBuilderAPI.currentUser();await openBackendDashboard(result.user,state.sites[result.user.email]||null)}catch(error){authView();if(error.status!==401)authMessage(error.message||'Supabase connection is unavailable. Start the YourBuilder backend and refresh this page.')}}
if(window.YourBuilderAPI)bootBackendSession();else if(legacyTestContext())render();else{authView();authMessage('Supabase client did not load. Refresh the page and try again.')}






function observeDashboardReveals(root){
  if(!root||typeof root.querySelectorAll!=="function")return;
  const targets=[...root.querySelectorAll(".main>.card,.page-editor>.card,.overview-workspace .metric-card,.overview-workspace .overview-lower>section,.template-dashboard-editor")];
  const unique=[...new Set(targets)];
  if(!unique.length)return;
  const reduced=typeof window.matchMedia==="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced||typeof window.IntersectionObserver!=="function"){
    unique.forEach(element=>element.classList.add("yb-reveal-visible"));
    return;
  }
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      requestAnimationFrame(()=>entry.target.classList.add("yb-reveal-visible"));
      observer.unobserve(entry.target);
    });
  },{threshold:.08,rootMargin:"0px 0px -24px 0px"});
  unique.forEach(element=>{element.classList.add("yb-reveal-pending");observer.observe(element)});
}

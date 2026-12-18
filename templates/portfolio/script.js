(function(){
  "use strict";
  function initPortfolioTemplate(root){
    const scope=root||document,site=scope.querySelector('.yb-portfolio');
    if(site&&site.dataset.scriptReady==='true')return;
    const menu=scope.querySelector('[data-portfolio-menu]'),nav=scope.querySelector('[data-portfolio-nav]');
    if(!menu||!nav)return;
    if(site)site.dataset.scriptReady='true';
    function selectPage(id){scope.querySelectorAll('[data-portfolio-page-content]').forEach(p=>p.classList.toggle('is-active',p.getAttribute('data-portfolio-page-content')===id));site.querySelectorAll('a[data-portfolio-page]').forEach(a=>{if(a.getAttribute('data-portfolio-page')===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}
    function fromHash(){const id=window.location.hash.replace(/^#portfolio-page-/,'');if(id)selectPage(id);}
    menu.addEventListener('click',()=>{const open=nav.classList.toggle('is-open');menu.setAttribute('aria-expanded',String(open));});
    site.addEventListener('click',event=>{const link=event.target.closest('a[data-portfolio-page]');if(!link)return;selectPage(link.getAttribute('data-portfolio-page'));nav.classList.remove('is-open');menu.setAttribute('aria-expanded','false');});
    window.addEventListener('hashchange',fromHash);fromHash();
  }
  const api={initPortfolioTemplate};
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(typeof globalThis!=='undefined')globalThis.YourBuilderPortfolioTemplateScript=api;
  if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>initPortfolioTemplate(document));
})();

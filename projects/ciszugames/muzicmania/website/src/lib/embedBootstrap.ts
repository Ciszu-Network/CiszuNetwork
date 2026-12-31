/**
 * Script mínimo que se ejecuta antes de hidratar en el <head>.
 *
 * 1) Detecta el modo embedido (iframe + embed=1 o marca persistente) y lo
 *    guarda en sessionStorage para sobrevivir navegaciones SPA/recargas.
 * 2) Parchea history.pushState/replaceState para conservar embed=1 y
 *    launcher=1 en todas las navegaciones internas de Next.
 * 3) Inicializa el puente postMessage del launcher (sesión/Cloudflare) cuando
 *    el iframe es del hub del launcher.
 */
export const EMBED_BOOTSTRAP_SCRIPT = `(function(){try{
var KEY='sb-obwzzmbvkrcscqwptlqo-auth-token';
var p=new URLSearchParams(window.location.search);
var inFrame=window.parent!==window;
var stored=false;
try{stored=sessionStorage.getItem('muzic_embed_active')==='1';}catch(e){}
var embed=inFrame&&(p.get('embed')==='1'||stored);
var launcherFlag=false;
if(embed){
  try{
    sessionStorage.setItem('muzic_embed_active','1');
    launcherFlag=p.get('launcher')==='1'||sessionStorage.getItem('muzic_embed_launcher')==='1';
    if(launcherFlag)sessionStorage.setItem('muzic_embed_launcher','1');
  }catch(e){}
  window.__MUZIC_EMBED__=true;
  document.documentElement.dataset.muzicEmbed='1';
  var applyEmbed=function(u){
    try{
      if(u==null)return u;
      var url=new URL(String(u),window.location.href);
      if(url.origin!==window.location.origin)return u;
      if(url.searchParams.get('embed')!=='1')url.searchParams.set('embed','1');
      if(launcherFlag&&url.searchParams.get('launcher')!=='1')url.searchParams.set('launcher','1');
      return url.pathname+url.search+url.hash;
    }catch(e){return u;}
  };
  ['pushState','replaceState'].forEach(function(name){
    var orig=history[name];
    history[name]=function(state,title,url){
      if(url!=null)url=applyEmbed(url);
      return orig.call(history,state,title,url);
    };
  });
  var markBody=function(){
    try{if(document.body)document.body.dataset.muzicEmbed=embed?'1':'0';}catch(e){}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',markBody);else markBody();
  if(launcherFlag){
    var state=window.__MUZIC_LAUNCHER_EMBED__={pending:true,verified:false,sessionApplied:false};
    var notify=function(){try{window.dispatchEvent(new CustomEvent('muzic-launcher-embed'));}catch(e){}};
    var allowed=function(origin){return origin==='tauri://localhost'||origin==='http://tauri.localhost'||origin==='https://tauri.localhost'||/^http:\\/\\/localhost(:\\d+)?$/.test(origin);};
    var emitSession=function(session){try{window.dispatchEvent(new CustomEvent('muzic-launcher-session',{detail:{session:session||null}}));}catch(e){}};
    window.addEventListener('message',function(event){
      try{
        var data=event.data;
        if(!data||typeof data!=='object'||event.source!==window.parent||!allowed(String(event.origin||'')))return;
        if(data.type==='muzic-launcher-session'){
          try{
            if(data.session&&data.session.access_token){
              var raw=JSON.stringify(data.session);
              if(localStorage.getItem(KEY)!==raw)localStorage.setItem(KEY,raw);
              sessionStorage.removeItem(KEY);
              state.sessionApplied=true;
            }else if(data.session===null){
              localStorage.removeItem(KEY);
              sessionStorage.removeItem(KEY);
            }
          }catch(e){}
          if(data.verified){try{sessionStorage.setItem('cf_verified','true');}catch(e){}}
          state.pending=false;state.verified=Boolean(data.verified);
          notify();emitSession(data.session||null);return;
        }
        if(data.type==='muzic-launcher-guard-verified'){
          state.verified=true;
          try{sessionStorage.setItem('cf_verified','true');}catch(e){}
          notify();
        }
      }catch(e){}
    });
    window.parent.postMessage({type:'muzic-launcher-embed-ready'},'*');
  }
}
}catch(e){}})();`;

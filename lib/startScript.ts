/**
 * Runs in <head>. On a weak connection a part of the page's own code sometimes doesn't arrive, and
 * then nothing on the page can say so: it would stay on "Loading…" for good. This loads the page
 * once more by itself, and if that fails too, says it plainly. Parts that are only loaded ahead for
 * other pages don't count. The button is heard on the window: React, still waiting for its own
 * parts, stops clicks before they reach the button itself.
 */
export const startScript = `(function(){
var own=null,done=false;
document.addEventListener("DOMContentLoaded",function(){own={};[].forEach.call(document.scripts,function(s){own[s.src]=1})});
addEventListener("error",function(e){
  var t=e.target;
  if(done||!t||t.tagName!=="SCRIPT"||(t.src||"").indexOf("/_next/static/")<0||(own&&!own[t.src]))return;
  done=true;
  var last=0,key="mimo.loadedAgain";
  try{last=+sessionStorage.getItem(key)||0}catch(x){last=Date.now()}
  setTimeout(function(){
    if(Date.now()-last>30000){try{sessionStorage.setItem(key,String(Date.now()))}catch(x){}location.reload();return}
    var show=function(){
      var d=document.createElement("div");
      d.setAttribute("role","alert");
      d.style.cssText="position:fixed;inset:0;z-index:9999;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center;color:#fff;font-family:system-ui,sans-serif;background:linear-gradient(#2546d8,#7f94f7 55%,#3d5fe6 56%,#2342c9)";
      d.innerHTML='<b style="font-size:34px;line-height:1.1;letter-spacing:-.02em">The page didn\\u2019t load</b><span style="font-size:18px;max-width:420px">Check your connection, then try again. Your words and answers are safe.</span><button type="button" style="min-height:54px;padding:0 28px;border-radius:16px;background:#e9ff5e;color:#15171e;font-size:18px;font-weight:700">Try again</button>';
      addEventListener("click",function(c){if(d.contains(c.target)&&c.target.tagName==="BUTTON")location.reload()},true);
      document.body.appendChild(d);
    };
    document.body?show():document.addEventListener("DOMContentLoaded",show);
  },800);
},true);
})();`;

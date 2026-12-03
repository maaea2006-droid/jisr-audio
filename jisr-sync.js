/* Jisr account sync: Firebase Auth (email/password + Google) + Firestore progress.
   One shared module for all Jisr sections. LocalStorage stays the offline fallback. */
window.JisrSync=(function(){
var CFG={apiKey:"AIzaSyA7FDvzOC7BPq-88aUo4FzHAUnGCcuprow",authDomain:"jisr-99fd3.firebaseapp.com",projectId:"jisr-99fd3",appId:"1:486729171201:web:94336f35c9770bd5865b00"};
var SDK=[
 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'];
var auth=null,db=null,user=null,ctx=null,pushTm=null,dirty=false,sdkState=0,sdkCbs=[],unsub=null;
var authReady=false,peekQ=[];
function flushPeek(){var q=peekQ;peekQ=[];q.forEach(function(f){f()})}
function peek(scope,cb){var d0=false;function fin(d){if(d0)return;d0=true;cb(d)}setTimeout(function(){fin(null)},8000);peekQ.push(function(){if(!user||!db)return fin(null);db.collection('users').doc(user.uid).collection('progress').doc(scope).get().then(function(d){fin(d.exists?(d.data().done||{}):null)}).catch(function(){fin(null)})});if(authReady)flushPeek()}
var T={
 ar:{acct:'الحساب',signin:'تسجيل الدخول',signup:'حساب جديد',email:'الإيميل',pass:'الباسورد',google:'الدخول بحساب جوجل',skip:'ليس دلوقتي',signout:'تسجيل خروج',have:'عندك حساب؟ سجّل دخول',need:'لسه ماعملتش حساب؟ اعمل واحد',bad:'في حاجة غلط، جرب تاني',badmail:'الإيميل مش مظبوط',short:'الباسورد لازم ٦ حروف على الأقل',used:'الإيميل ده مسجل قبل كده، سجّل دخول',wrong:'إيميل أو باسورد غلط',saved:'تقدمك محفوظ في حسابك',notsaved:'تقدمك بيتحفظ على الموبايل بس',prompt:'سجّل حساب عشان تحفظ تقدمك',prompt2:'تقدمك في كل لغة هيتحفظ في حسابك ويرجعلك على أي موبايل',go:'يلا',synced:'متزامن',working:'ثانية...',weak:'الباسورد ضعيف',net:'مفيش نت، هنحاول تاني لما النت يرجع'},
 en:{acct:'Account',signin:'Sign in',signup:'Create account',email:'Email',pass:'Password',google:'Continue with Google',skip:'Not now',signout:'Sign out',have:'Have an account? Sign in',need:'No account? Create one',bad:'Something went wrong, try again',badmail:'Invalid email',short:'Password needs 6+ characters',used:'This email already has an account, sign in',wrong:'Wrong email or password',saved:'Progress saved to your account',notsaved:'Progress saved on this device only',prompt:'Create an account to save your progress',prompt2:'Your progress in every language stays in your account and follows you to any phone',go:"Let's go",synced:'Synced',working:'One moment...',weak:'Weak password',net:'No connection, will retry when back online'}};
function t(k){var l=ctx&&ctx.lang?ctx.lang():'en';return (T[l]&&T[l][k])||T.en[k]||k}
function loadJs(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){rej(new Error('sdk'))};document.head.appendChild(s)})}
function ensureSdk(cb){
 if(sdkState===2)return cb();
 sdkCbs.push(cb); if(sdkState===1)return; sdkState=1;
 SDK.reduce(function(p,u){return p.then(function(){return loadJs(u)})},Promise.resolve())
  .then(function(){sdkState=2;sdkCbs.forEach(function(f){f()});sdkCbs=[]})
  .catch(function(){sdkState=0;sdkCbs=[];toast(t('net'))});
}
function docRef(){return db.collection('users').doc(user.uid).collection('progress').doc(ctx.scope)}
function merge(L,R){
 var d={},k;
 for(k in (L.done||{}))d[k]=L.done[k];
 for(k in (R.done||{}))d[k]=Math.max(d[k]||0,R.done[k]);
 var stars=0;for(k in d)stars+=d[k];
 var out={done:d,stars:stars,xp:Math.max(L.xp||0,R.xp||0)};
 if((R.last||'')>(L.last||'')){out.streak=R.streak||0;out.last=R.last||''}
 else{out.streak=L.streak||0;out.last=L.last||''}
 return out;
}
function snap(){var S=ctx.S;return{stars:S.stars||0,xp:S.xp||0,streak:S.streak||0,last:S.last||'',done:S.done||{}}}
function apply(M){var S=ctx.S;S.done=M.done;S.stars=M.stars;S.xp=M.xp;S.streak=M.streak;S.last=M.last}
function push(){
 if(!user||!db)return;
 var d=snap();d.upd=Date.now();
 docRef().set(d).then(function(){dirty=false;bar()}).catch(function(){dirty=true});
}
function pushSoon(){clearTimeout(pushTm);pushTm=setTimeout(push,1500)}
function boot(){
 ensureSdk(function(){
  if(auth)return;
  try{firebase.initializeApp(CFG)}catch(e){}
  auth=firebase.auth();db=firebase.firestore();
  auth.onAuthStateChanged(function(u){
   var was=user;user=u;authReady=true;flushPeek();
   if(u&&!was){
    docRef().get({source:'server'}).catch(function(){return docRef().get()}).then(function(doc){
     var S0=snap();
     var M=doc.exists?merge(S0,doc.data()):S0;
     apply(M);ctx.save();
     var empty=!Object.keys(S0.done||{}).length&&!(S0.xp||0)&&!(S0.stars||0);
     if(doc.exists||!empty)push();
     bar();if(ctx.refresh)ctx.refresh();
    }).catch(function(){bar()});
   } else {bar();if(ctx.refresh)ctx.refresh()}
  });
 });
}
/* ---------- UI ---------- */
var el=null;
function css(){return 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit'}
function card(){return 'background:#fff;border-radius:22px;padding:22px;width:100%;max-width:340px;box-shadow:0 20px 60px rgba(0,0,0,.25);direction:'+(ctx.lang&&ctx.lang()==='ar'?'rtl':'ltr')}
function inp(id,ph,type){return '<input id="'+id+'" type="'+type+'" placeholder="'+ph+'" style="width:100%;box-sizing:border-box;border:2px solid #e5e7eb;border-radius:14px;padding:12px 14px;font-size:16px;margin:6px 0;outline:none">'}
function btn(id,txt,style){return '<button id="'+id+'" style="width:100%;border:0;border-radius:14px;padding:13px;font-size:16px;font-weight:700;cursor:pointer;margin:6px 0;'+style+'">'+txt+'</button>'}
function close(){if(el){el.remove();el=null}}
function open(mode){
 close();ensureSdk(function(){});
 mode=mode||'signin';
 el=document.createElement('div');el.style.cssText=css();
 var h='<div style="'+card()+'">'
  +'<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:19px">'+t(mode==='signup'?'signup':'signin')+'</b><button id="jsx" style="border:0;background:none;font-size:22px;cursor:pointer;color:#94a3b8">✕</button></div>'
  +inp('jse',t('email'),'email')+inp('jsp',t('pass'),'password')
  +'<div id="jse1" style="color:#dc2626;font-size:13px;min-height:18px;margin:2px 4px"></div>'
  +btn('jsm',t(mode==='signup'?'signup':'signin'),'background:#ff5a4f;color:#fff')
  +btn('jsg',t('google'),'background:#fff;color:#1f2937;border:2px solid #e5e7eb')
  +'<div style="text-align:center;margin-top:8px"><a id="jsw" href="#" style="color:#ff5a4f;font-size:14px">'+t(mode==='signup'?'have':'need')+'</a></div>'
  +'<div style="text-align:center;margin-top:4px"><a id="jsk" href="#" style="color:#94a3b8;font-size:13px">'+t('skip')+'</a></div>'
  +'</div>';
 el.innerHTML=h;document.body.appendChild(el);
 el.querySelector('#jsx').onclick=close;
 el.querySelector('#jsk').onclick=function(e){e.preventDefault();try{localStorage.setItem(ctx.scope+'_acct_skip','1')}catch(_){}close()};
 el.querySelector('#jsw').onclick=function(e){e.preventDefault();open(mode==='signup'?'signin':'signup')};
 el.querySelector('#jsm').onclick=function(){submit(mode)};
 el.querySelector('#jsg').onclick=google;
}
function err(m){var e=el&&el.querySelector('#jse1');if(e)e.textContent=m}
function submit(mode){
 var em=el.querySelector('#jse').value.trim(),pw=el.querySelector('#jsp').value;
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return err(t('badmail'));
 if(pw.length<6)return err(t('short'));
 err(t('working'));
 ensureSdk(function(){
  var p=mode==='signup'?auth.createUserWithEmailAndPassword(em,pw):auth.signInWithEmailAndPassword(em,pw);
  p.then(function(){close();toast(t('saved'))}).catch(function(e){
   var c=e&&e.code||'';
   err(c==='auth/email-already-in-use'?t('used'):(c==='auth/wrong-password'||c==='auth/user-not-found'||c==='auth/invalid-credential')?t('wrong'):c==='auth/weak-password'?t('weak'):t('bad'));
  });
 });
}
function google(){
 err(t('working'));
 ensureSdk(function(){
  var pr=new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(pr).then(function(){close();toast(t('saved'))}).catch(function(e){
   if(e&&(e.code==='auth/popup-blocked'||e.code==='auth/popup-closed-by-user'||e.code==='auth/operation-not-supported-in-this-environment')){
    auth.signInWithRedirect(pr).catch(function(){err(t('bad'))});
   } else err(t('bad'));
  });
 });
}
function toast(m){
 var d=document.createElement('div');
 d.style.cssText='position:fixed;bottom:90px;left:50%;transform:translateX(-50%);background:#1f2937;color:#fff;padding:10px 18px;border-radius:999px;font-size:14px;z-index:9999;box-shadow:0 8px 24px rgba(0,0,0,.3)';
 d.textContent=m;document.body.appendChild(d);
 setTimeout(function(){d.remove()},2600);
}
function bar(){
 var b=document.getElementById('jsacct');if(!b)return;
 if(user){b.innerHTML='<span style="font-size:13px;color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%;display:inline-block;vertical-align:middle">'+(user.email||'')+' · '+t('synced')+'</span> <a href="#" id="jsso" style="color:#ff5a4f;font-size:13px;font-weight:700">'+t('signout')+'</a>';
  b.querySelector('#jsso').onclick=function(e){e.preventDefault();auth.signOut();toast(t('notsaved'))};}
 else{b.innerHTML='<a href="#" id="jsso" style="color:#ff5a4f;font-size:14px;font-weight:700">👤 '+t('signin')+'</a> <span style="font-size:12px;color:#94a3b8">'+t('notsaved')+'</span>';
  b.querySelector('#jsso').onclick=function(e){e.preventDefault();open('signin')};}
}
function afterProgress(){
 if(user)return;
 try{if(localStorage.getItem(ctx.scope+'_acct_skip'))return}catch(_){}
 try{localStorage.setItem(ctx.scope+'_acct_skip','1')}catch(_){}
 el=document.createElement('div');el.style.cssText=css();
 el.innerHTML='<div style="'+card()+'"><b style="font-size:19px">'+t('prompt')+'</b><p style="color:#64748b;font-size:14px;line-height:1.6;margin:10px 0">'+t('prompt2')+'</p>'
  +btn('jsp1',t('go'),'background:#ff5a4f;color:#fff')+btn('jsp2',t('skip'),'background:#f1f5f9;color:#475569')+'</div>';
 document.body.appendChild(el);
 el.querySelector('#jsp1').onclick=function(){open('signup')};
 el.querySelector('#jsp2').onclick=close;
}
function init(o){
 ctx=o;boot();
 window.addEventListener('online',function(){if(dirty)push()});
}
return{init:init,open:open,bar:bar,peek:peek,pushSoon:pushSoon,afterProgress:afterProgress,user:function(){return user}};
})();

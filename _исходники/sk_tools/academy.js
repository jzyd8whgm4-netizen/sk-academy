/* ===== Академия СК, Тверской ФО: голосовые каналы, роли, экзамен ===== */
ICONS.mic='<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
ICONS.micoff='<path d="M4 4l16 16"/><path d="M9 9v2a3 3 0 0 0 5 2M15 8V6a3 3 0 0 0-6-.5M5 11a7 7 0 0 0 11 5.5M19 11a7 7 0 0 1-.6 2.8M12 18v3"/>';
ICONS.head='<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>';
ICONS.deaf='<path d="M4 15v-3a8 8 0 0 1 12-6.9M20 12v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M4 4l16 16"/>';
ICONS.leave='<path d="M3 14c5-5 13-5 18 0l-2.5 2.5-3-1.5v-2.5a10 10 0 0 0-7 0V15l-3 1.5z"/>';
ICONS.cap='<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>';

/* ---------- роли ---------- */
var ROLE_CLS={admin:'gold',lead:'blue',staff:'green',intern:'grey'};
function roleTag(r){return ROLES[r]?'<span class="rtag '+(ROLE_CLS[r]||'grey')+'">'+esc(ROLES[r])+'</span>':'';}

/* ---------- голосовые каналы (WebRTC, сигналы идут через базу) ---------- */
var V={cid:null,stream:null,muted:false,deaf:false,listen:false,pcs:{},all:{},unS:null,hb:null,tick:null,lvt:null,ctx:null,an:{},on:{},seen:{},joined:0,note:''};
window.SKV=V;
var ICE=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}];
function vCtx(){if(!V.ctx){var AC=window.AudioContext||window.webkitAudioContext;V.ctx=new AC();}if(V.ctx.state==='suspended')V.ctx.resume();return V.ctx;}
function vMembers(cid){var t=now(),r=[];Object.keys(V.all).forEach(function(k){var m=V.all[k];if(m&&m.cid===cid&&t-m.ts<60000)r.push(m);});return r.sort(function(a,b){return (a.joined||0)-(b.joined||0);});}
function vMine(){return S.me?V.cid+'_'+S.me.key:'';}
function vStart(){
 unsubs.push(S.db.collection('voice').where('ts','>',now()-120000).onSnapshot(function(sn){V.all={};sn.docs.forEach(function(d){V.all[d.id]=d.data();});vOnMembers();vPaint();},function(e){console.warn('voice',e);}));
 V.tick=setInterval(function(){vOnMembers();vPaint();},15000);
 V.lvt=setInterval(vLevels,140);
}
function vStop(){clearInterval(V.tick);clearInterval(V.lvt);V.all={};if(V.cid)vLeave(true);vDock();}
function vFakeMic(){var c=vCtx(),o=c.createOscillator(),g=c.createGain(),d=c.createMediaStreamDestination();o.frequency.value=330+Math.random()*300;g.gain.value=.35;o.connect(g);g.connect(d);o.start();return d.stream;}
async function vGetMic(){
 if(/[?&]fakemic=1/.test(location.search))return vFakeMic();
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('нет доступа к микрофону (нужен https)');
 return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
}
function vLevel(key,st){try{var c=vCtx(),src=c.createMediaStreamSource(st),an=c.createAnalyser();an.fftSize=512;src.connect(an);V.an[key]={an:an,buf:new Uint8Array(an.fftSize)};}catch(e){}}
function vLevels(){
 var on={};
 Object.keys(V.an).forEach(function(k){var a=V.an[k];try{a.an.getByteTimeDomainData(a.buf);}catch(e){return;}var s=0;for(var i=0;i<a.buf.length;i++){var v=(a.buf[i]-128)/128;s+=v*v;}if(Math.sqrt(s/a.buf.length)>0.02&&!(S.me&&k===S.me.key&&V.muted))on[k]=1;});
 V.on=on;
 var els=document.querySelectorAll('[data-vk]');for(var j=0;j<els.length;j++)els[j].classList.toggle('talk',!!on[els[j].getAttribute('data-vk')]);
}
function vBeat(){
 if(!V.cid||!S.me)return;
 S.db.doc('voice/'+vMine()).set({cid:V.cid,key:S.me.key,name:S.me.name||'',ts:now(),joined:V.joined,muted:!!(V.muted||V.listen),deaf:!!V.deaf,listen:!!V.listen}).catch(function(e){console.warn('beat',e);});
}
async function vJoin(cid){
 var c=S.channels[cid];if(!c||c.type!=='voice'||!canReadCh(c))return;
 if(V.cid===cid)return;
 if(V.cid)await vLeave(true);
 if(!window.RTCPeerConnection){toast('Этот браузер не поддерживает голосовую связь','err');return;}
 try{vCtx();}catch(e){}
 V.cid=cid;V.joined=now();V.muted=false;V.deaf=false;V.stream=null;V.listen=!canWriteCh(c);V.note=V.listen?'В этом канале говорят только те, кому разрешено. Вы слышите всех.':'';
 if(!V.listen){
  try{V.stream=await vGetMic();}
  catch(e){V.stream=null;V.listen=true;V.note='Микрофон недоступен: вы только слушаете. Разрешите доступ к микрофону в адресной строке браузера и подключитесь снова.';toast('Нет доступа к микрофону. Вы будете только слушать.','err');}
 }
 if(V.cid!==cid){if(V.stream)V.stream.getTracks().forEach(function(t){t.stop();});return;}
 if(V.stream)vLevel(S.me.key,V.stream);
 V.unS=S.db.collection('vsig').where('to','==',S.me.key).onSnapshot(function(sn){sn.docs.forEach(function(d){vSig(d.id,d.data());});},function(e){console.warn('vsig',e);});
 vBeat();V.hb=setInterval(vBeat,20000);
 vOnMembers();vPaint();
}
async function vLeave(silent){
 var cid=V.cid;if(!cid)return;
 clearInterval(V.hb);V.hb=null;
 if(V.unS){V.unS();V.unS=null;}
 Object.keys(V.pcs).forEach(vClose);
 if(V.stream){V.stream.getTracks().forEach(function(t){t.stop();});V.stream=null;}
 V.an={};V.on={};V.seen={};
 var mine=S.me?cid+'_'+S.me.key:'';
 V.cid=null;V.joined=0;V.note='';
 if(mine){try{await S.db.doc('voice/'+mine).delete();}catch(e){}}
 delete V.all[mine];
 if(!silent)vPaint();else vDock();
}
function vSend(to,kind,data){return S.db.doc('vsig/'+newId()).set({cid:V.cid,from:S.me.key,to:to,kind:kind,data:JSON.stringify(data),ts:now()}).catch(function(e){console.warn('vsend',e);});}
function vPeer(key){
 if(V.pcs[key])return V.pcs[key];
 var pc=new RTCPeerConnection({iceServers:ICE}),P={pc:pc,key:key,q:[],ready:false,offered:false,audio:null,state:'new',t:now()};
 V.pcs[key]=P;
 if(V.stream&&!V.listen)V.stream.getAudioTracks().forEach(function(t){pc.addTrack(t,V.stream);});
 else pc.addTransceiver('audio',{direction:'recvonly'});
 pc.onicecandidate=function(e){if(e.candidate)vSend(key,'ice',e.candidate.toJSON());};
 pc.ontrack=function(e){vAttach(P,e.streams&&e.streams[0]?e.streams[0]:new MediaStream([e.track]));};
 pc.onconnectionstatechange=function(){P.state=pc.connectionState;if(pc.connectionState==='failed'&&V.pcs[key]===P){vClose(key);setTimeout(vOnMembers,1500);}vPaint();};
 return P;
}
function vAttach(P,st){
 var box=$('#vaudio');if(!box){box=document.createElement('div');box.id='vaudio';box.style.display='none';document.body.appendChild(box);}
 if(!P.audio){P.audio=document.createElement('audio');P.audio.autoplay=true;P.audio.setAttribute('playsinline','');box.appendChild(P.audio);}
 P.audio.srcObject=st;P.audio.muted=!!V.deaf;var pr=P.audio.play();if(pr&&pr.catch)pr.catch(function(){});
 vLevel(P.key,st);
}
function vClose(k){var P=V.pcs[k];if(!P)return;try{P.pc.close();}catch(e){}if(P.audio){try{P.audio.srcObject=null;P.audio.remove();}catch(e){}}delete V.an[k];delete V.pcs[k];}
async function vOffer(key){
 var P=vPeer(key);if(P.offered)return;P.offered=true;
 try{var o=await P.pc.createOffer();await P.pc.setLocalDescription(o);vSend(key,'offer',{type:P.pc.localDescription.type,sdp:P.pc.localDescription.sdp});}
 catch(e){console.warn('offer',e);P.offered=false;}
}
async function vFlush(P){while(P.q.length){var c=P.q.shift();try{await P.pc.addIceCandidate(c);}catch(e){}}}
async function vSig(id,s){
 if(V.seen[id])return;V.seen[id]=1;
 S.db.doc('vsig/'+id).delete().catch(function(){});
 if(!V.cid||s.cid!==V.cid)return;
 var d;try{d=JSON.parse(s.data);}catch(e){return;}
 var P=vPeer(s.from);
 try{
  if(s.kind==='offer'){
   await P.pc.setRemoteDescription(d);P.ready=true;await vFlush(P);
   var a=await P.pc.createAnswer();await P.pc.setLocalDescription(a);
   vSend(s.from,'answer',{type:P.pc.localDescription.type,sdp:P.pc.localDescription.sdp});
  }else if(s.kind==='answer'){await P.pc.setRemoteDescription(d);P.ready=true;await vFlush(P);}
  else if(s.kind==='ice'){if(P.ready)await P.pc.addIceCandidate(d);else P.q.push(d);}
 }catch(e){console.warn('voice sig',s.kind,e);}
}
function vOnMembers(){
 if(!V.cid||!S.me)return;
 var mem=vMembers(V.cid),keys={};mem.forEach(function(m){keys[m.key]=1;});
 Object.keys(V.pcs).forEach(function(k){if(!keys[k]&&now()-V.pcs[k].t>3000)vClose(k);});
 mem.forEach(function(m){if(m.key===S.me.key)return;var P=V.pcs[m.key];if(!P)P=vPeer(m.key);if(S.me.key<m.key&&!P.offered)vOffer(m.key);});
}
function vSetMute(on){
 V.muted=!!on;if(V.stream)V.stream.getAudioTracks().forEach(function(t){t.enabled=!V.muted;});
 if(V.cid&&S.me)S.db.doc('voice/'+vMine()).update({muted:!!(V.muted||V.listen),deaf:!!V.deaf}).catch(function(){});
}
function vToggleMute(){if(V.listen){toast(V.note||'Микрофон недоступен');return;}if(V.deaf){V.deaf=false;vApplyDeaf();}vSetMute(!V.muted);vPaint();}
function vApplyDeaf(){Object.keys(V.pcs).forEach(function(k){if(V.pcs[k].audio)V.pcs[k].audio.muted=!!V.deaf;});}
function vToggleDeaf(){V.deaf=!V.deaf;vApplyDeaf();if(V.deaf)vSetMute(true);else if(!V.listen)vSetMute(false);else if(V.cid)S.db.doc('voice/'+vMine()).update({deaf:false}).catch(function(){});vPaint();}
function vChanHTML(c){
 var mem=vMembers(c.id),live=V.cid===c.id;
 var h='<a class="chan vc'+(S.chat.cid===c.id?' on':'')+(live?' live':'')+'" data-act="vcjoin" data-id="'+esc(c.id)+'"><span class="hash">'+ic('mic')+'</span><span class="cn">'+esc(c.name)+'</span>'+((c.writeRank||1)>1?'<span class="muted" title="Говорить могут не все">'+ic('lock')+'</span>':'')+(mem.length?'<span class="vcnt">'+mem.length+'</span>':'')+'</a>';
 mem.forEach(function(m){h+='<div class="vmem"><span class="vspk" data-vk="'+esc(m.key)+'">'+avatar(m.key,m.name,22)+'</span><span class="cn">'+esc(short(m.name))+'</span>'+(m.deaf?'<span class="vic">'+ic('deaf')+'</span>':(m.muted?'<span class="vic">'+ic('micoff')+'</span>':''))+'</div>';});
 return h;
}
function vPanel(){
 var b=$('#vpanel');if(!b)return;var c=S.channels[S.chat.cid];
 if(!c||c.type!=='voice'){b.innerHTML='';return;}
 var mem=vMembers(c.id),inCh=V.cid===c.id,h='';
 h+='<div class="vgrid">'+(mem.length?mem.map(function(m){var st=S.staff[m.key]||{},P=V.pcs[m.key],ok=m.key===S.me.key||!inCh||(P&&P.state==='connected');
  return '<div class="vtile vspk'+(m.key===S.me.key?' me':'')+'" data-vk="'+esc(m.key)+'">'+avatar(m.key,m.name,56)+'<b>'+esc(short(m.name))+'</b>'+roleTag(st.role)+(m.deaf?'<i class="vic">'+ic('deaf')+'</i>':(m.muted?'<i class="vic">'+ic('micoff')+'</i>':''))+(ok?'':'<small class="muted">соединение…</small>')+'</div>';}).join(''):'<div class="muted" style="padding:6px 2px">В канале пока никого.</div>')+'</div>';
 if(inCh){
  h+='<div class="vctl"><button class="btn'+(V.muted||V.listen?' danger':'')+'" data-act="vmute">'+ic(V.muted||V.listen?'micoff':'mic')+(V.listen?'Только слушаю':V.muted?'Включить микрофон':'Выключить микрофон')+'</button><button class="btn'+(V.deaf?' danger':'')+'" data-act="vdeaf">'+ic(V.deaf?'deaf':'head')+(V.deaf?'Включить звук':'Выключить звук')+'</button><button class="btn danger" data-act="vleave">'+ic('leave')+'Отключиться</button></div>'+(V.note?'<div class="muted vnote">'+esc(V.note)+'</div>':'');
 }else{
  h+='<div class="vctl"><button class="btn primary" data-act="vjoin" data-id="'+esc(c.id)+'">'+ic('mic')+'Подключиться к голосовому каналу</button></div>'+((c.writeRank||1)>1?'<div class="muted vnote">В этом канале говорят только те, кому разрешено. Остальные слушают.</div>':'');
 }
 b.innerHTML=h;
}
function vDock(){
 var d=$('#vdock');
 if(!V.cid||!S.me){if(d)d.remove();return;}
 var c=S.channels[V.cid]||{name:'канал'};
 if(!d){d=document.createElement('div');d.id='vdock';document.body.appendChild(d);}
 d.innerHTML='<div class="vd-i"><span class="vd-dot"></span><div style="min-width:0"><b>Голосовой канал</b><div class="muted vd-n" data-act="vcjoin" data-id="'+esc(V.cid)+'">'+esc(c.name)+'</div></div></div><button class="btn sm'+(V.muted||V.listen?' danger':'')+'" data-act="vmute" title="Микрофон">'+ic(V.muted||V.listen?'micoff':'mic')+'</button><button class="btn sm'+(V.deaf?' danger':'')+'" data-act="vdeaf" title="Звук">'+ic(V.deaf?'deaf':'head')+'</button><button class="btn sm danger" data-act="vleave" title="Отключиться">'+ic('leave')+'</button>';
}
function vPaint(){
 if(!S.me||!S.shell)return;
 if(S.area==='chat'){var sc=$('#side .chlist');var st=sc?sc.scrollTop:0;renderSide();sc=$('#side .chlist');if(sc)sc.scrollTop=st;vPanel();}
 vDock();
}
window.addEventListener('beforeunload',function(){if(V.cid&&S.me){try{S.db.doc('voice/'+vMine()).delete();}catch(e){}}});

/* ---------- подготовка к экзамену ---------- */
var LAWSH={fzsk:'ФЗ о СК',upk:'УПК',pk:'ПК',uk:'УК',koap:'КоАП',fzprok:'ФЗ о прокуратуре',fzpol:'ФЗ о полиции',advokat:'ФЗ об адвокатуре',gosluzhba:'ФЗ о госслужбе',konst:'Конституция'};
var X={stage:'home',mode:'exam',scope:{fzsk:1,upk:1,pk:1},qs:[],i:0,ok:0,wrong:[],ans:null,t0:0,limit:0,tm:null,res:null,list:null,mine:null,n:20};
function xPool(){return (LAWS||[]).filter(function(d){return X.scope[d.id];});}
function xArts(d){return d.sections.filter(function(x){return /^Статья/.test(x.h);});}
function xNum(h){var m=/^Статья\s+([^\s.]+(?:\.\d+)?)\.?/.exec(h);return m?m[1]:'';}
function xTitle(h){return h.replace(/^Статья\s+\S+?\.\s*/,'').trim();}
function xPick(arr,n,not){var r=[],g=0;while(r.length<n&&g++<400){var o=arr[Math.floor(Math.random()*arr.length)];if(o!==not&&r.indexOf(o)<0)r.push(o);}return r;}
function xGen(){
 var pool=xPool();if(!pool.length)return null;
 for(var tries=0;tries<60;tries++){
  var d=pool[Math.floor(Math.random()*pool.length)],arts=xArts(d).filter(function(a){return xTitle(a.h).length>6&&xNum(a.h);});
  if(arts.length<6)continue;
  var a=arts[Math.floor(Math.random()*arts.length)],ty=Math.floor(Math.random()*3),dis=xPick(arts,3,a),opts,stem,text='';
  if(dis.length<3)continue;
  var abbr=LAWSH[d.id]||d.title;
  if(ty===0){var tx=a.t.replace(/\s+/g,' ').trim();if(tx.length<120)continue;if(tx.length>360)tx=tx.slice(0,360).replace(/\s+\S*$/,'')+'…';text=tx;stem='О какой статье ('+abbr+') говорится в тексте?';opts=[a].concat(dis).map(function(o){return {l:'Статья '+xNum(o.h)+'. '+xTitle(o.h),ok:o===a};});}
  else if(ty===1){stem='Под каким номером в «'+abbr+'» находится статья «'+xTitle(a.h)+'»?';opts=[a].concat(dis).map(function(o){return {l:'Статья '+xNum(o.h),ok:o===a};});}
  else{stem='Как называется статья '+xNum(a.h)+' ('+abbr+')?';opts=[a].concat(dis).map(function(o){return {l:xTitle(o.h),ok:o===a};});}
  var seen={},bad=false;opts.forEach(function(o){if(seen[o.l])bad=true;seen[o.l]=1;});if(bad)continue;
  opts.sort(function(){return Math.random()-.5;});
  return {d:d,a:a,stem:stem,text:text,opts:opts,idx:d.sections.indexOf(a)};
 }
 return null;
}
function xStart(mode){
 var keys=Object.keys(X.scope).filter(function(k){return X.scope[k];});if(!keys.length){toast('Выберите хотя бы один закон','err');return;}
 X.mode=mode;X.qs=[];X.i=0;X.ok=0;X.wrong=[];X.ans=null;X.res=null;
 var n=mode==='exam'?X.n:1,q;for(var i=0;i<n;i++){q=xGen();if(!q)break;X.qs.push(q);}
 if(!X.qs.length){toast('В выбранных законах мало статей для вопросов','err');return;}
 X.stage='q';X.t0=now();X.limit=mode==='exam'?20*60000:0;
 clearInterval(X.tm);if(X.limit)X.tm=setInterval(xTick,1000);
 renderExam();
}
function xTick(){var el=$('#xtimer');if(S.view!=='exam'||X.stage!=='q'){clearInterval(X.tm);return;}var left=X.limit-(now()-X.t0);if(left<=0){clearInterval(X.tm);toast('Время вышло');xFinish();return;}if(el){var s=Math.floor(left/1000);el.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}}
function xPickAns(i){
 var q=X.qs[X.i];if(!q||X.ans!==null)return;X.ans=i;var ok=q.opts[i].ok;
 if(ok)X.ok++;else X.wrong.push({q:q,pick:i});
 if(X.mode==='train'){renderExam();return;}
 setTimeout(xNext,160);
}
function xNext(){
 if(X.mode==='train'){var q=xGen();if(q){X.qs.push(q);X.i++;X.ans=null;renderExam();}return;}
 if(X.i+1>=X.qs.length){xFinish();return;}
 X.i++;X.ans=null;renderExam();
}
function xGrade(p){return p>=85?'Отлично':p>=70?'Хорошо':p>=55?'Удовлетворительно':'Не сдан';}
async function xFinish(){
 clearInterval(X.tm);
 var total=X.mode==='train'?(X.ok+X.wrong.length):(X.qs.length),p=Math.round(100*X.ok/Math.max(1,total));
 X.res={ok:X.ok,total:total,pct:p,grade:xGrade(p),sec:Math.round((now()-X.t0)/1000)};X.stage='res';renderExam();
 if(X.mode!=='exam'||!S.me)return;
 try{
  var cur=(X.mine)||{hist:[]},hist=(cur.hist||[]).concat([{ts:now(),pct:p,ok:X.ok,total:total,laws:Object.keys(X.scope).filter(function(k){return X.scope[k];})}]).slice(-30);
  var best=Math.max(cur.best||0,p);
  await S.db.doc('exam/'+S.me.key).set({name:S.me.name||'',best:best,runs:(cur.runs||0)+1,last:p,lastTs:now(),hist:hist});
 }catch(e){toast('Результат не сохранён: '+errMsg(e),'err');}
}
function xSub(){
 if(X.sub){X.sub();X.sub=null;}
 if(!S.me)return;
 if(isLead()){X.sub=S.db.collection('exam').onSnapshot(function(sn){X.list=sn.docs.map(function(d){return Object.assign({id:d.id},d.data());});X.mine=(X.list.filter(function(r){return r.id===S.me.key;})[0])||null;if(S.view==='exam'&&X.stage==='home')renderExam();},function(){});}
 else{X.sub=S.db.doc('exam/'+S.me.key).onSnapshot(function(sn){X.mine=sn.exists?sn.data():null;if(S.view==='exam'&&X.stage==='home')renderExam();},function(){});}
}
function renderExam(){
 var main=$('#main');if(!main)return;
 if(!LAWS){main.innerHTML='<div class="h"><h2>Подготовка к экзамену</h2></div><div class="card empty">Загрузка законов…</div>';loadLaws().then(function(){if(S.view==='exam')renderExam();});return;}
 if(!X.sub&&S.me)xSub();
 var h='<div class="h"><h2>Подготовка к экзамену</h2><span class="muted">Тренажёр по законам Тверского федерального округа</span></div>';
 if(X.stage==='home'){
  var chips=Object.keys(LAWSH).filter(function(k){return (LAWS||[]).some(function(d){return d.id===k;});}).map(function(k){return '<a class="xchip'+(X.scope[k]?' on':'')+'" data-act="xscope" data-k="'+k+'">'+esc(LAWSH[k])+'</a>';}).join('');
  h+='<div class="card xcard"><h3>1. Что учим</h3><div class="xchips">'+chips+'</div><div class="muted" style="font-size:12.5px">Нажимайте на законы, чтобы включать и выключать их в вопросах.</div>'
   +'<h3 style="margin-top:18px">2. Как проверяем</h3><div class="xmodes"><div class="xmode"><b>Пробный экзамен</b><p class="muted">'+X.n+' вопросов, 20 минут. Верные ответы видны только в конце, результат сохраняется.</p><button class="btn primary" data-act="xstart" data-m="exam">Начать экзамен</button></div><div class="xmode"><b>Тренировка</b><p class="muted">Без ограничений: после каждого ответа сразу видно, верно ли.</p><button class="btn" data-act="xstart" data-m="train">Тренироваться</button></div></div></div>';
  var m=X.mine;
  h+='<div class="card xcard"><h3>Мои результаты</h3>'+(m&&m.hist&&m.hist.length?'<div class="xstat"><div><b>'+m.best+'%</b><span class="muted">лучший</span></div><div><b>'+(m.last||0)+'%</b><span class="muted">последний</span></div><div><b>'+(m.runs||0)+'</b><span class="muted">попыток</span></div></div><div class="xhist">'+m.hist.slice().reverse().slice(0,8).map(function(r){return '<div><span>'+esc(fmtTs(r.ts))+'</span><b>'+r.pct+'%</b><span class="muted">'+r.ok+' из '+r.total+' · '+xGrade(r.pct)+'</span></div>';}).join('')+'</div>':'<div class="muted">Пока нет попыток. Пройдите пробный экзамен.</div>')+'</div>';
  if(isLead()){
   var rows=(X.list||[]).slice().sort(function(a,b){return (b.last||0)-(a.last||0);});
   h+='<div class="card xcard"><h3>Результаты курсантов</h3>'+(rows.length?'<div class="xtbl"><div class="xr xh"><span>Курсант</span><span>Лучший</span><span>Последний</span><span>Попыток</span><span>Когда</span></div>'+rows.map(function(r){return '<div class="xr"><span>'+esc(short(r.name)||r.id)+'</span><b>'+(r.best||0)+'%</b><span>'+(r.last||0)+'%</span><span>'+(r.runs||0)+'</span><span class="muted">'+esc(r.lastTs?fmtTs(r.lastTs):'')+'</span></div>';}).join('')+'</div>':'<div class="muted">Пока никто не сдавал.</div>')+'</div>';
  }
 }else if(X.stage==='q'){
  var q=X.qs[X.i],train=X.mode==='train',fin=X.ans!==null;
  h+='<div class="card xcard"><div class="xtop"><span class="muted">'+(train?'Тренировка · верно: '+X.ok+' из '+(X.i+(fin?1:0)):'Вопрос '+(X.i+1)+' из '+X.qs.length)+'</span><span class="sp"></span>'+(X.limit?'<b id="xtimer">20:00</b>':'')+'<button class="btn sm" data-act="xhome">'+(train?'Закончить':'Выйти')+'</button></div>'
   +(train?'':'<div class="xbar"><i style="width:'+Math.round(100*X.i/X.qs.length)+'%"></i></div>')
   +'<div class="muted" style="font-size:12px;margin:12px 0 6px">'+esc(q.d.title)+'</div><div class="xstem">'+esc(q.stem)+'</div>'+(q.text?'<div class="xtext">«'+esc(q.text)+'»</div>':'')
   +'<div class="sheet">'+q.opts.map(function(o,i){var cls='';if(train&&fin){cls=o.ok?' ok':(X.ans===i?' bad':' no');}else if(!train&&X.ans===i)cls=' sel';return '<a class="shl qo'+cls+'" data-act="xpick" data-i="'+i+'">'+esc(o.l)+'</a>';}).join('')+'</div>'
   +(train&&fin?'<div style="margin-top:14px"><button class="btn primary" data-act="xnext">Следующий вопрос</button> <button class="btn" data-act="lawopen" data-id="'+esc(q.d.id)+'" data-i="'+q.idx+'">Открыть статью</button></div>':'')+'</div>';
 }else if(X.stage==='res'){
  var r=X.res;
  h+='<div class="card xcard"><div class="xres '+(r.pct>=55?'good':'bad')+'"><div class="xbig">'+r.pct+'%</div><div><b>'+esc(r.grade)+'</b><div class="muted">Верно '+r.ok+' из '+r.total+' · '+Math.floor(r.sec/60)+' мин '+(r.sec%60)+' с</div></div></div>'
   +(X.wrong.length?'<h3 style="margin-top:16px">Над чем поработать</h3>'+X.wrong.map(function(w){var q=w.q,good=q.opts.filter(function(o){return o.ok;})[0];return '<div class="xwr"><div class="muted" style="font-size:12px">'+esc(q.d.title)+'</div><div>'+esc(q.stem)+(q.text?' «'+esc(q.text.slice(0,140))+'…»':'')+'</div><div class="xl bad">Ваш ответ: '+esc(q.opts[w.pick].l)+'</div><div class="xl good">Верно: '+esc(good.l)+'</div><a class="lnk" data-act="lawopen" data-id="'+esc(q.d.id)+'" data-i="'+q.idx+'">Открыть статью</a></div>';}).join(''):'<p>Ошибок нет, отличный результат.</p>')
   +'<div style="margin-top:16px"><button class="btn primary" data-act="xstart" data-m="exam">Ещё раз</button> <button class="btn" data-act="xhome">К выбору</button></div></div>';
 }
 main.innerHTML=h;
}
Object.assign(ACT,{
 vcjoin:function(el){var cid=el.dataset.id;openChannel(cid);vJoin(cid);},
 vjoin:function(el){vJoin(el.dataset.id);},
 vleave:function(){vLeave(false);},
 vmute:vToggleMute,vdeaf:vToggleDeaf,
 xscope:function(el){X.scope[el.dataset.k]=!X.scope[el.dataset.k];renderExam();},
 xstart:function(el){xStart(el.dataset.m);},
 xpick:function(el){xPickAns(+el.dataset.i);},
 xnext:xNext,
 xhome:function(){clearInterval(X.tm);if(X.stage==='q'&&X.mode==='train'&&X.ok+X.wrong.length>0){xFinish();return;}X.stage='home';renderExam();}
});

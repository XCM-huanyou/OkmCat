/* OkmCat 官网自定义功能(整合版): 返回首页/日夜切换/登录遮罩/演奏录制/下载本地化
   由 reinject-okmcat-custom.sh 挂载, 重建官网后重跑该脚本即可 */
(function(){
'use strict';
function ready(fn){ if(document.readyState!=='loading') fn(); else document.addEventListener('DOMContentLoaded',fn); }
ready(function(){
  // 1. 返回首页按钮插入导航
  var nav=document.querySelector('.nav-brand-group');
  if(nav && !document.getElementById('back-home-btn')){
    var a=document.createElement('a');
    a.href='/';a.id='back-home-btn';a.title='返回首页';a.textContent='← 返回首页';
    nav.insertBefore(a, nav.firstChild);
  }
  // 2. 录制器DOM
  if(!document.getElementById('okm-rec-btn')){
    document.body.insertAdjacentHTML('beforeend', '<div id="okm-rec-btn" title="录制演奏并保存到云端"><span class="ic">🎹</span><span class="lbl">录制保存</span></div>\n  <div id="okm-rec-panel">\n    <h4>🎹 演奏录制</h4>\n    <p class="okm-tip">开始后弹奏键盘（A-Z、数字键），停止并保存到云端</p>\n    <input id="okm-title" type="text" maxlength="50" placeholder="给这段演奏起个名字">\n    <div class="okm-row">\n      <button id="okm-rec-start" type="button">● 开始录制</button>\n      <button id="okm-rec-stop" type="button">■ 停止</button>\n      <button id="okm-rec-save" type="button">☁ 保存</button>\n    </div>\n    <div id="okm-rec-status"></div>\n    <div id="okm-rec-err"></div>\n  </div>\n  <div id="okm-toast"></div>');
  }
  // 3. 各功能脚本
  try{

    fetch('/okmcat/auth.php',{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
      if(d.logged_in) return;
      var dock=document.querySelector('.playground-dock');
      if(!dock) return;
      dock.style.position='relative';
      var mask=document.createElement('div');
      mask.style.cssText='position:absolute;inset:0;z-index:20;border-radius:14px;background:rgba(10,16,25,.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#eef4fb;';
      var icon=document.createElement('div'); icon.textContent='🔒'; icon.style.cssText='font-size:26px;';
      var txt=document.createElement('div'); txt.textContent='登录后可调整桌宠设置'; txt.style.cssText='font-size:13.5px;opacity:.85;';
      var btn=document.createElement('button'); btn.type='button'; btn.textContent='前往登录';
      btn.style.cssText='padding:8px 26px;border:none;border-radius:999px;cursor:pointer;background:linear-gradient(90deg,#42a4f4,#2f86dd);color:#fff;font-size:13.5px;font-weight:600;box-shadow:0 8px 20px rgba(44,154,226,.4);';
      btn.addEventListener('click',function(){location.href='/login/';});
      mask.appendChild(icon); mask.appendChild(txt); mask.appendChild(btn);
      dock.appendChild(mask);
    }).catch(function(){});
  
;

    (function(){
      function getCookie(n){var m=document.cookie.match(new RegExp('(?:^|;\\s*)'+n+'=([^;]+)'));return m?decodeURIComponent(m[1]):null;}
      function mode(){var v=getCookie('mbt_theme_night');return v==='2'?'day':'night';}
      function apply(){var d=mode()==='day';document.body.classList.toggle('day',d);
        var th=document.querySelector('.okmcat-dn .th');if(th)th.textContent=d?'☀️':'🌙';}
      function setMode(m){document.cookie='mbt_theme_night='+(m==='day'?'2':'1')+';path=/;max-age=31536000';apply();}
      function mount(){
        var nav=document.querySelector('.nav-brand-group');
        if(!nav||document.querySelector('.okmcat-dn')){apply();return;}
        var a=document.createElement('a');a.href='javascript:;';a.className='okmcat-dn';a.title='黑夜/白天切换';
        a.innerHTML='<span class="tr"><span class="th">🌙</span></span>';
        a.addEventListener('click',function(){setMode(mode()==='day'?'night':'day');});
        var btn=document.getElementById('back-home-btn');
        nav.insertBefore(a, btn?btn.nextSibling:null);
        apply();
      }
      if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',mount);}else{mount();}
    })();
  
;

  (function(){
    var auth={logged_in:false,nonce:''};
    var rec={active:false,start:0,notes:[],seed:null,seedId:0};
    var btn=document.getElementById('okm-rec-btn'),panel=document.getElementById('okm-rec-panel'),
        st=document.getElementById('okm-rec-status'),errEl=document.getElementById('okm-rec-err'),
        startBtn=document.getElementById('okm-rec-start'),stopBtn=document.getElementById('okm-rec-stop'),saveBtn=document.getElementById('okm-rec-save');
    function okmLog(ev,info){try{fetch('/okmcat/api.php',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'action=clientlog&ev='+ev+'&info='+encodeURIComponent(info||'')});}catch(e){}}
    function toast(t){var el=document.getElementById('okm-toast');el.textContent=t;el.style.display='block';clearTimeout(el._t);el._t=setTimeout(function(){el.style.display='none';},2600);}
    function err(t){errEl.textContent=t||'';}
    btn.addEventListener('click',function(){panel.style.display=panel.style.display==='block'?'none':'block';okmLog('panel_toggle','display='+panel.style.display);if(panel.style.display==='block'&&!document.getElementById('okm-title').value.trim())document.getElementById('okm-title').focus();});
    fetch('/okmcat/auth.php',{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){auth=d;}).catch(function(){});

    function targetOk(e){var t=e.target;return !(t&&((t.tagName==='INPUT')||(t.tagName==='TEXTAREA')||t.isContentEditable));}
    window.addEventListener('keydown',function(e){
      if(!rec.active||e.repeat||!e.code||!targetOk(e))return;
      rec.notes.push({k:e.code,t:+((performance.now()-rec.start)/1000).toFixed(3),u:0});
    },true);
    window.addEventListener('keyup',function(e){
      if(!rec.active||!e.code||!targetOk(e))return;
      for(var i=rec.notes.length-1;i>=0;i--){if(rec.notes[i].k===e.code&&!rec.notes[i].u){rec.notes[i].u=+((performance.now()-rec.start)/1000-rec.notes[i].t).toFixed(3);break;}}
    },true);

    var syncing=false;
    function getBuiltinRecBtn(){var ov=document.getElementById('performance-overlay');return ov?ov.querySelector('.perf-ctrl-btn'):null;}
    startBtn.addEventListener('click',function(){
      var nm=document.getElementById('okm-title').value.trim();
      if(!nm){err('请先填写要录制的名字');document.getElementById('okm-title').focus();okmLog('rec_blocked_noname','');return;}
      err('');
      if(!syncing){var br=getBuiltinRecBtn();if(br&&br.textContent.trim()!=='■'){syncing=true;br.dispatchEvent(new MouseEvent('click',{bubbles:true}));syncing=false;}}
      rec.active=true;rec.notes=[];rec.start=performance.now();
      if(rec.seed){/* 续作: 新音符时间从0计, 保存时拼到seed后 */}
      startBtn.style.display='none';stopBtn.style.display='block';err('');okmLog('rec_start','seed='+!!rec.seed);
      st.innerHTML='<span class="dot"></span>录制中… 弹奏键盘演奏（已录 0 音符）';
      var counter=setInterval(function(){
        if(!rec.active){clearInterval(counter);return;}
        st.innerHTML='<span class="dot"></span>录制中… 弹奏键盘演奏（已录 '+rec.notes.length+' 音符）';
      },300);
    });
    stopBtn.addEventListener('click',function(){
      if(!syncing){var br2=getBuiltinRecBtn();if(br2&&br2.textContent.trim()==='■'){syncing=true;br2.dispatchEvent(new MouseEvent('click',{bubbles:true}));syncing=false;}}
      rec.active=false;stopBtn.style.display='none';
      if(!rec.notes.length){st.textContent='未录到音符，再试一次';startBtn.style.display='block';okmLog('rec_stop_empty','0');return;}
      okmLog('rec_stop','notes='+rec.notes.length);
      st.textContent='已录 '+rec.notes.length+' 个音符，起个名字保存吧';
      saveBtn.style.display='block';
    });
    saveBtn.addEventListener('click',function(){
      okmLog('save_click','auth='+(auth.logged_in?1:0)+' notes='+rec.notes.length);
      if(!auth.logged_in){toast('请先登录后再保存（右上角头像登录）');location.href='/login/';return;}
      if(!auth.nonce){err('登录状态获取中, 请稍等再点保存');return;}
      var title=document.getElementById('okm-title').value.trim()||(rec.seed?rec.seed.title:'未命名演奏');
      var notes=rec.seed?rec.seed.data.concat(rec.notes.map(function(n){return{k:n.k,t:+(n.t+rec.seed.duration).toFixed(3),u:n.u};})):rec.notes;
      var dur=notes.length?Math.max.apply(null,notes.map(function(n){return n.t+(n.u||0.15);})):0;
      var body='action=save&nonce='+encodeURIComponent(auth.nonce)+'&title='+encodeURIComponent(title)+'&data='+encodeURIComponent(JSON.stringify(notes))+'&duration='+dur.toFixed(2);
      if(rec.seedId)body+='&id='+rec.seedId;
      err('保存中…');
      fetch('/okmcat/api.php',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body})
      .then(function(r){return r.json();}).then(function(d){
        if(d.ok){err('');okmLog('save_ok','id='+d.id);toast('☁ '+d.msg+'（用户中心可播放/续作）');st.textContent='已保存《'+title+'》';
          rec.seedId=d.id;rec.seed={title:title,data:notes,duration:dur};
          saveBtn.style.display='none';startBtn.style.display='block';
        }else{okmLog('save_fail',d.msg||'?');err(d.msg||'保存失败');}
      }).catch(function(){err('网络错误');});
    });

    // 播放
    function playNotes(notes,done){
      var end=0;
      notes.forEach(function(n){
        setTimeout(function(){window.dispatchEvent(new KeyboardEvent('keydown',{code:n.k}));},n.t*1000);
        var u=n.u||0.15;setTimeout(function(){window.dispatchEvent(new KeyboardEvent('keyup',{code:n.k}));},(n.t+u)*1000);
        if(n.t+u>end)end=n.t+u;
      });
      if(done)setTimeout(done,end*1000+300);
      return end;
    }
    function loadRecord(id,cb){
      fetch('/okmcat/api.php?action=get&id='+id,{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(d){
        if(d.ok&&d.record){d.record.data=JSON.parse(d.record.data);cb(d.record);}else{toast(d.msg||'记录不存在');}
      }).catch(function(){toast('加载失败');});
    }
    // 内置"演奏"按钮联动: 点击自动开始录制并打开面板
    var autoOpening=false;
    ['hero-perform-btn','btn-perform-demo'].forEach(function(id){
      var b=document.getElementById(id);
      if(!b)return;
      b.addEventListener('click',function(){
        if(autoOpening||rec.active)return;
        panel.style.display='block';
        startBtn.dispatchEvent(new MouseEvent('click',{bubbles:true}));
        st.innerHTML='<span class="dot"></span>录制中… 弹奏键盘（已录 0 音符），停止后点保存';
        toast('🎹 已同步开启录制，点左下角面板停止并保存');
      });
    });

    // 在演奏模式面板的控制条上注入"保存"按钮(面板懒加载, 轮询挂载)
    function injectSaveBtn(){
      if(document.getElementById('okm-save-fab'))return;
      var ov=document.getElementById('performance-overlay');
      if(!ov)return;
      var ctrls=ov.querySelector('div');
      if(!ctrls)return;
      var b=document.createElement('button');
      b.id='okm-save-fab';b.type='button';b.className='perf-ctrl-btn';
      b.textContent='💾保存';b.title='停止录制并保存到云端';
      b.style.cssText='width:auto;padding:0 10px;font-size:12px;font-weight:700;';
      b.addEventListener('click',function(){
        panel.style.display='block';
        if(rec.active){stopBtn.dispatchEvent(new MouseEvent('click',{bubbles:true}));return;}
        if(rec.notes.length){saveBtn.style.display='block';st.textContent='已录 '+rec.notes.length+' 个音符，点下方「保存」上传到云端';}
        else{
          var nm2=document.getElementById('okm-title').value.trim();
          if(!nm2){panel.style.display='block';err('请先填写要录制的名字');document.getElementById('okm-title').focus();toast('✏️ 请先在录制面板填写名字');return;}
          startBtn.dispatchEvent(new MouseEvent('click',{bubbles:true}));toast('🎹 录制中… 弹奏键盘，完成后再点我停止');
        }
      });
      ctrls.appendChild(b);
    }
    setInterval(injectSaveBtn,1200);
    // 内置●录制按钮联动: 点击即同步我的录制; 未填曲名则拦截并提示
    function hookBuiltinRec(){
      var ov=document.getElementById('performance-overlay');
      if(!ov)return;
      var btn=ov.querySelector('.perf-ctrl-btn');
      if(!btn||btn._okmHooked)return;
      btn._okmHooked=true;
      btn.addEventListener('click',function(e){
        if(syncing)return;
        var nm=document.getElementById('okm-title').value.trim();
        if(!nm){
          e.stopPropagation();e.preventDefault();
          panel.style.display='block';
          err('请先填写要录制的名字');
          document.getElementById('okm-title').focus();
          toast('✏️ 请先在录制面板填写名字');
          okmLog('builtin_blocked_noname','');
          return;
        }
        panel.style.display='block';err('');
        var wasOn=btn.textContent.trim()==='■';
        if(wasOn){if(rec.active){syncing=true;stopBtn.dispatchEvent(new MouseEvent('click',{bubbles:true}));syncing=false;}}
        else{if(!rec.active){syncing=true;startBtn.dispatchEvent(new MouseEvent('click',{bubbles:true}));syncing=false;}}
      },true);
    }
    setInterval(hookBuiltinRec,1200);

    // 自动打开演奏模式面板(抑制自动录制联动)
    function openPerformOverlay(){
      var demo=document.getElementById('playground');
      if(demo)demo.scrollIntoView({behavior:'smooth',block:'center'});
      var b=document.getElementById('btn-perform-demo');
      if(b){autoOpening=true;b.dispatchEvent(new MouseEvent('click',{bubbles:true}));setTimeout(function(){autoOpening=false;},400);}
    }

    var qs=new URLSearchParams(location.search);
    if(qs.get('play')){
      loadRecord(qs.get('play'),function(r){
        openPerformOverlay();
        toast('▶ 正在播放《'+r.title+'》');
        playNotes(r.data,function(){toast('■ 播放完毕');});
      });
    }
    if(qs.get('record')){
      loadRecord(qs.get('record'),function(r){
        rec.seed={title:r.title,data:r.data,duration:parseFloat(r.duration)||0};rec.seedId=r.id;
        document.getElementById('okm-title').value=r.title;
        openPerformOverlay();
        panel.style.display='block';
        st.textContent='已载入《'+r.title+'》('+r.data.length+'音符)，点「开始录制」继续创作，保存将更新原记录';
      });
    }
  })();
  
  }catch(e){ if(window.console) console.error('okmcat custom error', e); }
});
})();

(function(){
  var manifest=null;
  function localize(){
    if(!manifest)return;
    document.querySelectorAll('a[href*="releases/download/"]').forEach(function(a){
      var m=a.href.match(/releases\/download\/([^\/]+)\/([^\/?#]+)/);
      if(m&&manifest.files.indexOf(m[2])>-1){a.href='/okmcat/releases/'+m[1]+'/'+m[2];}
    });
    document.querySelectorAll('a[href^="/okmcat/releases/"]').forEach(function(a){
      var m=(a.getAttribute('href')||'').match(/^\/okmcat\/releases\/([^\/]+)\/([^\/?#]+)/);
      if(m&&manifest.files.indexOf(m[2])>-1&&m[1]!==manifest.tag){
        a.href='/okmcat/releases/'+manifest.tag+'/'+m[2];
      }
    });
  }
  fetch('/okmcat/releases/latest.json',{cache:'no-store'})
    .then(function(r){return r.json();})
    .then(function(d){
      manifest=d;
      try{var raw=localStorage.getItem('okmcat_gh_meta_v1');
        if(raw){var m=JSON.parse(raw);if(m&&m.tag&&m.tag!==d.tag)localStorage.removeItem('okmcat_gh_meta_v1');}
      }catch(e){}
      localize();setTimeout(localize,2000);setTimeout(localize,4000);
    }).catch(function(){});
})();

/* ===== 下载帮助卡: 平台分类 + 高级感 ===== */
(function(){
  function classify(t){
    if(/macos|mac os|apple|dmg/i.test(t)) return 'macos';
    if(/linux|ubuntu|麒麟|deb|appimage/i.test(t)) return 'linux';
    if(/windows|webview2|win7|\.exe/i.test(t)) return 'windows';
    return 'other';
  }
  var CATS=[['all','全部'],['windows','Windows'],['macos','macOS'],['linux','Linux'],['other','通用']];
  var NAMES={windows:'Windows',macos:'macOS',linux:'Linux',other:'通用'};
  function init(){
    var cards=Array.prototype.slice.call(document.querySelectorAll('.macos-tip-card'));
    if(!cards.length||document.getElementById('tip-cat-bar'))return;
    var counts={all:cards.length,windows:0,macos:0,linux:0,other:0};
    cards.forEach(function(card){
      var t=(card.querySelector('.tip-title')||{}).textContent||card.textContent||'';
      var cat=classify(t);
      card.setAttribute('data-tip-cat',cat);
      counts[cat]++;
      if(!card.querySelector('.tip-cat-badge')){
        var b=document.createElement('span');
        b.className='tip-cat-badge tc-'+cat;
        b.textContent=NAMES[cat];
        card.appendChild(b);
      }
    });
    var bar=document.createElement('div');
    bar.id='tip-cat-bar';
    CATS.forEach(function(c){
      if(c[0]!=='all'&&counts[c[0]]===0)return;
      var btn=document.createElement('button');
      btn.type='button';
      btn.className='tip-cat-btn'+(c[0]==='all'?' active':'');
      btn.setAttribute('data-cat',c[0]);
      btn.innerHTML=c[1]+'<i>'+counts[c[0]]+'</i>';
      btn.addEventListener('click',function(){
        bar.querySelectorAll('.tip-cat-btn').forEach(function(x){x.classList.remove('active');});
        btn.classList.add('active');
        cards.forEach(function(card){
          var show=c[0]==='all'||card.getAttribute('data-tip-cat')===c[0];
          card.classList.toggle('tip-hide',!show);
        });
      });
      bar.appendChild(btn);
    });
    cards[0].parentNode.insertBefore(bar,cards[0]);
    // 按访问设备自动选中对应平台分类
    var ua=navigator.userAgent||'';
    var os=/Windows/i.test(ua)?'windows':(/Mac OS X|Macintosh/i.test(ua)?'macos':((/Linux|X11/i.test(ua)&&!/Android/i.test(ua))?'linux':'all'));
    if(os!=='all'&&counts[os]>0){
      var target=bar.querySelector('.tip-cat-btn[data-cat="'+os+'"]');
      if(target)target.click();
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
  setTimeout(init,1500);
})();

/* ===== 带谱演奏: ?score=xxx 左侧挂载乐谱面板(可拖动/可收成音符图标) ===== */
(function(){
  var m=location.search.match(/[?&]score=([a-z0-9]+)/);
  if(!m)return;
  fetch('/okmcat/scores.php?id='+m[1],{cache:'no-store'})
    .then(function(r){return r.json();})
    .then(function(d){
      if(!d||!d.ok||!d.score)return;
      var s=d.score;

      // 位置记忆(钳制在视口内)
      function clampPos(x,y,w,h){
        return {
          x:Math.max(4,Math.min(window.innerWidth-w-4,x)),
          y:Math.max(4,Math.min(window.innerHeight-h-4,y))
        };
      }
      var saved=null;
      try{saved=JSON.parse(localStorage.getItem('okm_score_pos')||'null');}catch(e){}

      // 迷你音符图标(收起态)
      var mini=document.createElement('button');
      mini.type='button';mini.id='okm-score-mini';mini.title='展开乐谱：'+s.name;
      mini.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 18V6.5l8-2V15"/><circle cx="7" cy="18" r="2.5"/><circle cx="15" cy="15" r="2.5"/></svg>';
      mini.style.display='none';
      document.body.appendChild(mini);

      var panel=document.createElement('div');
      panel.id='okm-score-panel';
      var lines=s.jianpu.map(function(l){return '<div class="osp-line">'+l.replace(/</g,'&lt;')+'</div>';}).join('');
      panel.innerHTML=
        '<div class="osp-head"><span class="osp-title">'+s.name+'</span>'+
        '<span class="osp-cat">'+s.cat+'</span>'+
        '<button class="osp-fold" type="button" title="收起/展开">−</button>'+
        '<button class="osp-close" type="button" title="收为图标">×</button></div>'+
        '<div class="osp-body">'+lines+
        '<div class="osp-tip"><b>提示</b> '+s.tip+'</div>'+
        '<div class="osp-hint">看谱演奏 → 点亮下方「演奏模式」跟弹</div></div>';
      document.body.appendChild(panel);

      // 初始位置
      var px=saved&&typeof saved.x==='number'?saved.x:18;
      var py=saved&&typeof saved.y==='number'?saved.y:96;
      var p=clampPos(px,py,panel.offsetWidth||238,panel.offsetHeight||300);
      panel.style.left=p.x+'px';panel.style.top=p.y+'px';panel.style.right='auto';

      // 面板拖动(标题栏)
      var dragging=false,sx=0,sy=0,sl=0,st=0,moved=false;
      var head=panel.querySelector('.osp-head');
      head.style.cursor='grab';
      head.addEventListener('pointerdown',function(e){
        if(e.target.closest('button'))return;
        dragging=true;moved=false;
        var r=panel.getBoundingClientRect();
        sx=e.clientX;sy=e.clientY;sl=r.left;st=r.top;
        head.setPointerCapture(e.pointerId);
        head.style.cursor='grabbing';
      });
      head.addEventListener('pointermove',function(e){
        if(!dragging)return;
        var dx=e.clientX-sx,dy=e.clientY-sy;
        if(Math.abs(dx)+Math.abs(dy)>4)moved=true;
        if(!moved)return;
        var q=clampPos(sl+dx,st+dy,panel.offsetWidth,panel.offsetHeight);
        panel.style.left=q.x+'px';panel.style.top=q.y+'px';
      });
      function endDrag(){
        if(dragging&&moved){
          try{localStorage.setItem('okm_score_pos',JSON.stringify({x:parseFloat(panel.style.left),y:parseFloat(panel.style.top)}));}catch(e){}
        }
        dragging=false;head.style.cursor='grab';
      }
      head.addEventListener('pointerup',endDrag);
      head.addEventListener('pointercancel',endDrag);

      // × 收成音符图标(记住位置)
      panel.querySelector('.osp-close').addEventListener('click',function(){
        panel.style.display='none';
        var r=panel.getBoundingClientRect();
        var q=clampPos(r.left,r.top,52,52);
        mini.style.left=q.x+'px';mini.style.top=q.y+'px';
        mini.style.display='inline-flex';
        try{localStorage.setItem('okm_score_mini','1');localStorage.setItem('okm_score_mini_pos',JSON.stringify(q));}catch(e){}
      });
      // 折叠
      panel.querySelector('.osp-fold').addEventListener('click',function(){
        panel.classList.toggle('folded');
        this.textContent=panel.classList.contains('folded')?'+':'−';
      });

      // 迷你图标: 点击展开 + 可拖动
      var md=false,msx=0,msy=0,msl=0,mst=0,mmoved=false;
      mini.addEventListener('pointerdown',function(e){
        md=true;mmoved=false;
        var r=mini.getBoundingClientRect();
        msx=e.clientX;msy=e.clientY;msl=r.left;mst=r.top;
        mini.setPointerCapture(e.pointerId);
      });
      mini.addEventListener('pointermove',function(e){
        if(!md)return;
        var dx=e.clientX-msx,dy=e.clientY-msy;
        if(Math.abs(dx)+Math.abs(dy)>4)mmoved=true;
        if(!mmoved)return;
        var q=clampPos(msl+dx,mst+dy,52,52);
        mini.style.left=q.x+'px';mini.style.top=q.y+'px';
      });
      mini.addEventListener('pointerup',function(){
        md=false;
        if(mmoved){
          try{localStorage.setItem('okm_score_mini_pos',JSON.stringify({x:parseFloat(mini.style.left),y:parseFloat(mini.style.top)}));}catch(e){}
          return;
        }
        // 点击: 展开面板到图标位置
        var q=clampPos(parseFloat(mini.style.left)||18,parseFloat(mini.style.top)||96,panel.offsetWidth||238,panel.offsetHeight||300);
        panel.style.left=q.x+'px';panel.style.top=q.y+'px';
        panel.style.display='';
        mini.style.display='none';
        try{localStorage.setItem('okm_score_mini','0');localStorage.setItem('okm_score_pos',JSON.stringify(q));}catch(e){}
      });

      // 恢复收起状态
      try{
        if(localStorage.getItem('okm_score_mini')==='1'){
          panel.style.display='none';
          var mp=JSON.parse(localStorage.getItem('okm_score_mini_pos')||'null');
          var q2=mp?clampPos(mp.x,mp.y,52,52):{x:18,y:96};
          mini.style.left=q2.x+'px';mini.style.top=q2.y+'px';
          mini.style.display='inline-flex';
        }
      }catch(e){}
    }).catch(function(){});
})();

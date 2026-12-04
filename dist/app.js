(() => {
  'use strict';
  const baseFoods=JSON.parse(document.getElementById('food-data').textContent);
  const Import=window.MenuImport;
  const $=id=>document.getElementById(id);
  const renderRecipe=window.MealRecipes.mount(document);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const storageKey='today-menu-v1';
  let saved={};try{saved=JSON.parse(localStorage.getItem(storageKey))||{};}catch{}
  let custom=[];
  for(const raw of Array.isArray(saved.custom)?saved.custom.slice(0,500):[]){try{custom.push(Import.normalize(raw));}catch{}}
  let foods=Import.merge(baseFoods,custom);
  const validCategories=new Set(['all','imported',...foods.map(f=>f.category)]);
  const state={category:validCategories.has(saved.category)?saved.category:'all',mild:saved.mild===true,excluded:new Set(Array.isArray(saved.excluded)?saved.excluded.filter(id=>foods.some(f=>f.id===id)):[]),current:null,draws:0,drawing:false,timer:null,confirmed:false};
  function persist(){try{localStorage.setItem(storageKey,JSON.stringify({category:state.category,mild:state.mild,excluded:[...state.excluded],custom}));return true;}catch{return false;}}
  const filtered=()=>foods.filter(f=>(state.category==='all'||(state.category==='imported'?f.custom:f.category===state.category))&&(!state.mild||f.spicy===false));
  const available=()=>filtered().filter(f=>!state.excluded.has(f.id));
  const icon=name=>`<svg aria-hidden="true"><use href="#${name}"/></svg>`;
  const placeholder=()=>`<div class="food-placeholder" aria-hidden="true"><svg viewBox="0 0 32 32"><use href="#bowl"/></svg><small>我的美味 · 可导入图片链接</small></div>`;
  let toastTimer;
  const toast=message=>{$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2400);};
  function choose(pool,avoid){const choices=pool.length>1?pool.filter(f=>f.id!==avoid):pool;return choices.length?choices[Math.floor(Math.random()*choices.length)]:null;}
  function imagePath(food){return food.asset||(baseFoods.some(f=>f.id===food.id)?`images/${food.id}.webp`:'');}
  function cancelDraw(){if(state.timer)clearTimeout(state.timer);state.timer=null;state.drawing=false;$('pick-card').classList.remove('drawing');$('pick-card').setAttribute('aria-busy','false');}
  function renderResult(){
    const f=state.current,pool=available();
    renderRecipe(f,state.drawing);
    $('pick-card').classList.toggle('no-result',!f);
    $('draw').disabled=state.drawing||pool.length===0;$('confirm').disabled=state.drawing||!f;
    $('result-number').textContent=f?String(foods.indexOf(f)+1).padStart(2,'0'):'—';
    $('result-prompt').textContent=!f?'给美味一次登场的机会':state.confirmed?'今天的菜单，决定了！':'不如今天，就吃这个吧';
    $('dish-name').textContent=f?f.name:'还没有候选菜';
    $('dish-tags').innerHTML=f?`<span class="tag category">${esc(f.label)}</span>${f.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}`:'';
    $('dish-description').textContent=f?f.desc:state.category==='imported'?'先导入一份自己的菜单，也可以切回“随便，都可以”。':'恢复几道候选菜，或换个分类，让下一顿的灵感重新出发。';
    $('draw-label').textContent=pool.length===0?'暂无可抽的菜':state.drawing?'美味正在路上…':state.draws?'再抽一次':'帮我选一个';
    $('confirm').lastElementChild.textContent=state.confirmed?'已决定':'就吃这个';
    $('result-foot').textContent=state.confirmed?`好，就吃${f.name}。祝你这一餐吃得开心！`:pool.length===1?'目前只有这一道候选，可以换个分类发现更多。':pool.length===0?'导入菜单、清除筛选或点击菜单里的 +，都能增加候选。':'不用想太多，下一口说不定就是惊喜。';
    $('result-foot').classList.toggle('decision',state.confirmed);
    if(f){
      const image=$('hero-image'),photo=image.parentElement,src=imagePath(f);
      photo.classList.toggle('photo-fallback',!src);
      photo.querySelector('.food-placeholder')?.remove();photo.insertAdjacentHTML('afterbegin',placeholder());
      image.onerror=()=>photo.classList.add('photo-fallback');
      if(src){image.src=src;image.alt=f.name+'实物照片';}else{image.removeAttribute('src');image.alt='';}
      $('hero-source').hidden=!f.source;
      if(f.source){$('hero-source').href=f.source;$('hero-source').setAttribute('aria-label',f.name+'的图片来源：'+f.credit);}
    }
  }
  function renderMenu(){
    const list=filtered();
    $('menu-count').textContent=list.length;$('pool-count').textContent=available().length;
    $('custom-count').textContent=foods.filter(f=>f.custom).length;$('total-count').textContent=foods.length;
    $('export-menu').disabled=custom.length===0;
    $('reset').disabled=state.excluded.size===0;
    $('excluded-count').textContent=state.excluded.size?`已排除 ${state.excluded.size} 道`:'点击 − 排除今天不想吃的';
    $('menu-grid').innerHTML=list.map(f=>{
      const excluded=state.excluded.has(f.id),src=imagePath(f);
      return `<article class="food-card${excluded?' excluded':''}${state.current?.id===f.id?' current-pick':''}"><div class="food-photo${src?'':' photo-fallback'}">${placeholder()}${src?`<img src="${esc(src)}" alt="${esc(f.name)}" loading="lazy" referrerpolicy="no-referrer" width="480" height="320">`:''}<span class="food-category">${esc(f.custom?'我的菜单 · '+f.label:f.label)}</span><span class="excluded-cover">今日休息</span><button class="exclude" type="button" data-exclude="${esc(f.id)}" aria-pressed="${excluded}" aria-label="${excluded?'恢复':'排除'}${esc(f.name)}" title="${excluded?'恢复候选':'今天不想吃'}">${icon(excluded?'plus':'minus')}</button></div><div class="food-info"><div class="food-info-top"><h3>${esc(f.name)}</h3><span class="flavor">${f.spicy===true?'有辣口味':f.spicy===false?'不辣口味':'辣度未标'}</span></div><div class="food-bottom"><span>${esc(f.tags[0])}</span>${f.source?`<a href="${esc(f.source)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(f.name)}的图片来源">图片来源 ↗</a>`:'<span>我的菜单</span>'}</div></div></article>`;
    }).join('');
    $('empty-menu').style.display=list.length?'none':'block';
    document.querySelectorAll('[data-category]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.category===state.category?'true':'false'));
    $('mild').checked=state.mild;
  }
  function reconcile(){cancelDraw();state.confirmed=false;const pool=available();if(!state.current||!pool.some(f=>f.id===state.current.id))state.current=choose(pool);renderResult();renderMenu();return persist();}
  function draw(){const pool=available();if(state.drawing||!pool.length)return;state.confirmed=false;state.drawing=true;$('pick-card').classList.add('drawing');$('pick-card').setAttribute('aria-busy','true');renderResult();const delay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:650;state.timer=setTimeout(()=>{state.current=choose(pool,state.current?.id);state.draws++;cancelDraw();renderResult();renderMenu();},delay);}
  document.querySelector('.categories').addEventListener('click',event=>{const b=event.target.closest('[data-category]');if(b){state.category=b.dataset.category;reconcile();}});
  $('mild').addEventListener('change',event=>{state.mild=event.target.checked;reconcile();});
  $('menu-grid').addEventListener('click',event=>{const b=event.target.closest('[data-exclude]');if(!b)return;const id=b.dataset.exclude,f=foods.find(f=>f.id===id);if(state.excluded.has(id)){state.excluded.delete(id);toast(`${f.name}已回到候选菜单`);}else{state.excluded.add(id);toast(`今天先不吃${f.name}`);}reconcile();$('menu-grid').querySelector(`[data-exclude="${id}"]`)?.focus({preventScroll:true});});
  $('menu-grid').addEventListener('error',event=>{if(event.target.tagName==='IMG')event.target.parentElement.classList.add('photo-fallback');},true);
  $('reset').addEventListener('click',()=>{state.excluded.clear();reconcile();toast('所有美味，都回来啦');});
  $('clear-filters').addEventListener('click',()=>{state.category='all';state.mild=false;reconcile();});
  $('draw').addEventListener('click',draw);
  $('confirm').addEventListener('click',()=>{if(state.current&&!state.drawing){state.confirmed=true;renderResult();toast(`今天就吃${state.current.name}，开饭！`);}});

  let pending=[],inputTicket=0;
  function importStatus(text,error=false){$('import-status').textContent=text;$('import-status').classList.toggle('error',error);}
  function preview(){
    $('import-preview').replaceChildren();pending=[];
    try{
      const parsed=Import.parse($('menu-text').value);pending=parsed.items;
      if(!$('menu-text').value.trim()){importStatus('');}
      else importStatus(`识别到 ${pending.length} 道菜${parsed.duplicates?`，已合并 ${parsed.duplicates} 个重复菜名`:''}。${parsed.errors.length?`\n${parsed.errors.length} 项无法导入：\n${parsed.errors.slice(0,3).join('\n')}${parsed.errors.length>3?'\n…其余请检查原文件':''}`:''}`,parsed.errors.length>0);
      for(const f of pending.slice(0,16)){const tag=document.createElement('span');tag.textContent=f.name;$('import-preview').append(tag);}
      if(pending.length>16){const more=document.createElement('span');more.textContent=`另有 ${pending.length-16} 道`;$('import-preview').append(more);}
    }catch(e){importStatus(e.message,true);}
    $('import-submit').disabled=pending.length===0;
    $('import-submit').textContent=pending.length?`确认导入 ${pending.length} 道菜`:'确认导入';
  }
  $('open-import').addEventListener('click',()=>{$('menu-import').open=true;});
  $('menu-text').addEventListener('input',()=>{inputTicket++;preview();});
  $('menu-file').addEventListener('change',async event=>{
    const file=event.target.files[0],ticket=++inputTicket;if(!file)return;
    if(!/\.(txt|csv|tsv|json)$/i.test(file.name)){pending=[];$('import-submit').disabled=true;importStatus('请选择 TXT、CSV、TSV 或 JSON 菜单文件。',true);return;}
    if(file.size>1024*1024){pending=[];$('import-submit').disabled=true;importStatus('文件超过 1 MB，请拆分后再导入。',true);return;}
    $('import-submit').disabled=true;importStatus('正在读取文件…');
    try{const bytes=await file.arrayBuffer();let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{text=new TextDecoder('gb18030').decode(bytes);}if(ticket!==inputTicket)return;$('menu-text').value=text;preview();}catch{if(ticket===inputTicket)importStatus('文件读取失败，请重新选择或直接粘贴菜单。',true);}
  });
  $('import-submit').addEventListener('click',()=>{
    if(!pending.length)return;
    const map=new Map(($('import-mode').value==='replace'?[]:custom).map(f=>[Import.key(f.name),f]));
    for(const f of pending){const k=Import.key(f.name);map.set(k,{...map.get(k),...Object.fromEntries(Object.entries(f).filter(([,v])=>v!==undefined&&v!==''))});}
    if(map.size>500){importStatus('我的菜单最多保存500道菜，请选择“替换我的菜单”或分批整理。',true);return;}
    const n=pending.length;custom=[...map.values()];foods=Import.merge(baseFoods,custom);
    state.excluded=new Set([...state.excluded].filter(id=>foods.some(f=>f.id===id)));
    state.current=null;if($('import-only').checked){state.category='imported';state.mild=false;}
    const savedOk=reconcile();
    $('menu-text').value='';$('menu-file').value='';pending=[];preview();
    importStatus(`已导入 ${n} 道菜，我的菜单现在有 ${custom.length} 道。${savedOk?'已保存到当前浏览器。':'本次可用，但浏览器未能保存；请导出菜单备份。'}`,!savedOk);
    toast(`菜单已导入，现在就能随机抽取`);
  });
  function download(name,type,text){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  const template='\uFEFF名称,分类,辣度,图片链接,图片来源,描述\r\n宫保鸡丁,家常中餐,是,,,鸡丁鲜嫩，花生酥脆\r\n番茄炒蛋,家常中餐,否,,,酸甜开胃的家常菜\r\n红烧肉,家常中餐,否,,,酱香浓郁，配饭刚好\r\n';
  $('download-template').addEventListener('click',()=>download('菜单导入模板.csv','text/csv;charset=utf-8',template));
  $('export-menu').addEventListener('click',()=>download('我的菜单.json','application/json;charset=utf-8',JSON.stringify({items:custom},null,2)));
  $('date').textContent=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
  state.current=available()[0]||null;renderResult();renderMenu();
})();

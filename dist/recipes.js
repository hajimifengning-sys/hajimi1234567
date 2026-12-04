(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MealRecipes=api;
})(typeof window!=='undefined'?window:this,function(){
  'use strict';
  const key=value=>String(value==null?'':value).trim().replace(/\s+/g,'').toLowerCase();
  const aliases={'西红柿炒鸡蛋':'番茄炒蛋','西红柿炒蛋':'番茄炒蛋','番茄炒鸡蛋':'番茄炒蛋','西兰花炒蒜蓉':'蒜蓉西兰花'};
  const escape=value=>String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function createIndex(list){
    const index=Object.create(null);
    list.forEach(recipe=>{index[key(recipe.name)]=recipe;});
    return index;
  }
  function find(index,name){const k=key(name);return index[key(aliases[k]||k)]||null;}
  function photo(recipe,food){
    // Embedded assets keep the standalone Android edition fully offline.
    return food&&/^data:image\/(?:jpeg|webp);base64,/.test(food.asset||'')?food.asset:recipe.image;
  }
  function mount(doc){
    const data=doc.getElementById('recipe-data');
    const index=createIndex(JSON.parse(data.textContent));
    const foodIndex=createIndex(JSON.parse(doc.getElementById('food-data').textContent));
    const get=id=>doc.getElementById(id);
    const panel=get('recipe-panel'),button=get('view-recipe');
    button.addEventListener('click',()=>{
      if(button.disabled)return;
      panel.open=true;
      panel.scrollIntoView({block:'start',behavior:'smooth'});
      get('recipe-summary').focus({preventScroll:true});
    });
    panel.addEventListener('toggle',()=>button.setAttribute('aria-expanded',String(panel.open)));
    return function render(food,busy){
      const recipe=food?find(index,food.name):null;
      button.disabled=!food||!!busy;
      button.textContent=recipe?'查看食谱 · 用料与做法':'查看食谱';
      get('recipe-name').textContent=food?food.name+'的做法':'先抽一道喜欢的菜';
      get('recipe-meta').textContent=recipe?recipe.servings+' · 约'+recipe.minutes+'分钟':food?'暂未收录这道菜的食谱':'抽中后可查看用料与完整步骤';
      get('recipe-content').hidden=!recipe;
      get('recipe-empty').hidden=!!recipe;
      get('recipe-empty').textContent=food?'这道菜暂未收录食谱。现有120道带图菜单中的菜名可自动匹配；可以换一道试试。':'先从候选菜单里抽一道菜，再来看今天怎么做。';
      // Clear the previous dish completely when a custom name has no recipe.
      get('recipe-ingredients').innerHTML=recipe?recipe.ingredients.map(item=>'<li>'+escape(item)+'</li>').join(''):'';
      get('recipe-steps').innerHTML=recipe?recipe.steps.map(item=>'<li>'+escape(item)+'</li>').join(''):'';
      get('recipe-tip').textContent=recipe?recipe.tip:'';
      get('recipe-tip').hidden=!recipe||!recipe.tip;
      get('recipe-variant').textContent=recipe?recipe.variant:'';
      const image=get('recipe-image');
      image.parentElement.classList.remove('recipe-photo-error');
      image.onerror=()=>image.parentElement.classList.add('recipe-photo-error');
      if(recipe){image.src=photo(recipe,foodIndex[key(recipe.name)]||food);image.alt=food.name+'成品参考图';}
      else{image.removeAttribute('src');image.alt='';}
      const source=get('recipe-image-source');
      source.hidden=!recipe;
      if(recipe)source.href=recipe.imageSource;else source.removeAttribute('href');
      const ref=get('recipe-reference');
      ref.hidden=!recipe||!recipe.reference;
      if(recipe&&recipe.reference){ref.href=recipe.reference.url;ref.textContent=recipe.reference.title+' ↗';}
      else{ref.removeAttribute('href');ref.textContent='';}
    };
  }
  return {key,createIndex,find,photo,mount};
});

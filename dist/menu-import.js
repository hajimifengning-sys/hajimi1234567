(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MenuImport=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const labels={chinese:'家常中餐',noodles:'面食小吃',western:'西式风味',japanese:'日式料理',light:'清爽轻食',other:'自定义菜单'};
  const categoryAliases={中餐:'chinese',中式:'chinese',川菜:'chinese',粤菜:'chinese',家常中餐:'chinese',面食:'noodles',小吃:'noodles',面食小吃:'noodles',西餐:'western',西式:'western',西式风味:'western',日料:'japanese',日式:'japanese',日式料理:'japanese',沙拉:'light',轻食:'light',清爽轻食:'light',自定义:'other',自定义菜单:'other'};
  const fields={名称:'name',菜名:'name',食物名称:'name',name:'name',分类:'category',类别:'category',category:'category',辣度:'spicy',是否辣:'spicy',辣不辣:'spicy',spicy:'spicy',图片:'image',图片链接:'image',图片地址:'image',image:'image',图片来源:'source',来源:'source',source:'source',描述:'desc',说明:'desc',desc:'desc',description:'desc'};
  const key=name=>String(name).normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
  const clean=value=>String(value??'').trim();
  function safeUrl(value){const text=clean(value);if(!text)return '';try{const u=new URL(text);if(u.protocol!=='https:'||u.username||u.password)throw new Error();return u.href;}catch{throw new Error('图片和来源链接请使用完整的 https:// 地址');}}
  function normalize(raw){
    if(typeof raw==='string')raw={name:raw};
    if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('这一项需要包含菜名');
    const item={};for(const [field,value]of Object.entries(raw)){const mapped=fields[clean(field).toLowerCase()];if(mapped)item[mapped]=value;}
    const name=clean(item.name);if(!name)throw new Error('缺少菜名');if(name.length>60)throw new Error('菜名请控制在60个字以内');
    const categoryText=clean(item.category);const category=categoryText?(labels[categoryText]?categoryText:categoryAliases[categoryText]||'other'):undefined;
    const spiceText=clean(item.spicy).toLowerCase();let spicy;
    if(!spiceText||['未知','未标','辣度未标','null'].includes(spiceText))spicy=undefined;
    else if(['true','1','是','辣','微辣','中辣','重辣','有辣'].includes(spiceText))spicy=true;
    else if(['false','0','否','不辣','无辣','清淡'].includes(spiceText))spicy=false;
    else throw new Error('辣度请填“是 / 否”或“辣 / 不辣”');
    const desc=clean(item.desc);if(desc.length>300)throw new Error('描述请控制在300个字以内');
    return {name,category,label:category?labels[category]:undefined,spicy,image:safeUrl(item.image),source:safeUrl(item.source),desc};
  }
  function table(text,delimiter){
    const rows=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(quoted||!cell.trim()){quoted=!quoted;}else cell+=c;}
      else if(c===delimiter&&!quoted){row.push(cell);cell='';}
      else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}
      else cell+=c;
    }
    if(quoted)throw new Error('CSV 有未闭合的双引号，请检查文件');
    row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
  }
  function parse(input){
    const text=String(input).replace(/^\uFEFF/,'').trim();if(!text)return {items:[],errors:[],duplicates:0};if(text.length>200000)throw new Error('菜单内容过长，请分批导入（每批最多500道）');
    let raw=[];
    if(text[0]==='['||text[0]==='{'){
      let data;try{data=JSON.parse(text);}catch{throw new Error('JSON 格式有误，请检查括号和逗号');}
      raw=Array.isArray(data)?data:data.items||data.foods;if(!Array.isArray(raw))throw new Error('JSON 需要是菜单数组，或包含 items 数组');
    }else{
      const first=text.split(/\r?\n/)[0];let delimiter='';
      for(const candidate of ['\t',',','，'])if(first.includes(candidate)){delimiter=candidate;break;}
      if(delimiter){
        const rows=table(text,delimiter);const header=rows[0].map(v=>fields[clean(v).toLowerCase()]);const hasHeader=header.includes('name');
        const columns=hasHeader?header:['name','category','spicy','image','source','desc'];
        raw=(hasHeader?rows.slice(1):rows).map(row=>Object.fromEntries(columns.map((field,i)=>[field||'ignored',row[i]||''])));
      }else raw=text.split(/\r?\n/).map(v=>v.trim()).filter(Boolean).filter((v,i)=>!(i===0&&['名称','菜名','name'].includes(v.toLowerCase())));
    }
    if(raw.length>500)throw new Error('每批最多导入500道菜，请分批操作');
    const items=[],errors=[],seen=new Set();let duplicates=0;
    raw.forEach((r,i)=>{try{const item=normalize(r);const k=key(item.name);if(seen.has(k)){duplicates++;return;}seen.add(k);items.push(item);}catch(e){errors.push(`第 ${i+1} 项：${e.message}`);}});
    return {items,errors,duplicates};
  }
  function merge(base,custom){
    const byName=new Map(base.map(f=>[key(f.name),f]));
    for(const raw of custom){const item=normalize(raw);const old=byName.get(key(item.name));const matched=base.find(f=>key(f.name)===key(item.name));
      const original=matched||old;
      byName.set(key(item.name),{...original,id:matched?matched.id:('custom-'+encodeURIComponent(key(item.name))),name:item.name,category:item.category||original?.category||'other',label:item.label||original?.label||'自定义菜单',spicy:item.spicy??original?.spicy??null,custom:true,asset:item.image||original?.asset||(matched?`images/${matched.id}.webp`:''),image:item.image||original?.image||'',source:item.source||(item.image?item.image:original?.source)||'',credit:item.image?'导入的图片链接':original?.credit||'我的菜单',desc:item.desc||original?.desc||'这是你亲自挑选的美味，今天就试试它吧。',tags:item.category||!original?['我的菜单',item.spicy===true?'有辣口味':item.spicy===false?'不辣口味':'辣度未标']:original.tags});
    }
    return [...byName.values()];
  }
  return {parse,normalize,merge,key,table};
});

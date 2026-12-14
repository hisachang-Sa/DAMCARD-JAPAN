'use strict';
const $=id=>document.getElementById(id);
const KEY='damCardTechoJapan_v1', APP='ダムカード手帳 全国版';
const isObject=x=>x&&typeof x==='object'&&!Array.isArray(x);
const escapeHtml=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=x=>String(x??'').normalize('NFKC').toLowerCase().trim();
const text=(x,n=2000)=>typeof x==='string'?x.trim().slice(0,n):'';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const uniq=arr=>[...new Set(arr)];
const safeUrl=x=>{try{const u=new URL(x);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}};
const prefs='北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
const options=prefs.map(p=>'<option>'+p+'</option>').join('');
const idOk=x=>/^(?:dam-[a-z]+-|custom-)[a-zA-Z0-9_-]{12,80}$/.test(x);
const newId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
function legacyId(id,index,x){let h=2166136261;for(const char of JSON.stringify([id,index,x.date,x.method,x.giver,x.memo]))h=Math.imul(h^char.charCodeAt(0),16777619);return "legacy-"+(h>>>0).toString(16)+"-"+index}
function normalizeState(input){
 if(!isObject(input))throw Error('バックアップ形式が違います');
 const raw=input.records??input; if(!isObject(raw)||Object.keys(raw).length>10000)throw Error('バックアップ形式が違います');
 const records=Object.create(null);
 for(const [id,r] of Object.entries(raw)){
  if(!idOk(id)||!isObject(r)||!Array.isArray(r.copies))continue;
  let copies=r.copies.filter(isObject).slice(0,200).map((x,index)=>({id:text(x.id,100)||legacyId(id,index,x),method:/お土産|プレゼント/.test(x.method)?'お土産':'自分で',giver:text(x.giver,80),memo:text(x.memo,1200),date:/^\d{4}-\d{2}-\d{2}$/.test(x.date)?x.date:''}));
  let note=text(r.note);if(copies.length||note)records[id]={copies,note};
 }
 const custom=Array.isArray(input.custom)?input.custom.slice(0,2000).filter(x=>isObject(x)&&/^custom-/.test(x.id)&&idOk(x.id)&&prefs.includes(x.pref)&&text(x.dam,90)).map(x=>({id:x.id,dam:text(x.dam,90),pref:x.pref,prefectures:[x.pref],version:text(x.version,100),category:'自分で追加',kind:'custom',review:text(x.review,1200)})):[];
 return {records,custom};
}
let state=normalizeState({records:{},custom:[]}),cards=[],filter='all',page=0,selection=[],noticeTimer,saveAction;
try{state=normalizeState(JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{setTimeout(()=>notice('保存データを読めません。設定からバックアップを確認してください。'),0)}
function notice(s){$('notice').hidden=false;$('notice').textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,5200)}
function persist(next){
 try{localStorage.setItem(KEY,JSON.stringify(next));state=next;render(true);return true}
 catch{notice('保存できませんでした。Safariの設定と空き容量を確認してください。');return false}
}
const record=id=>state.records[id]||{copies:[],note:''};
function replace(id,r){let records={...state.records};if(r.copies.length||r.note)records[id]=r;else delete records[id];return persist({...state,records})}
function cardName(x){return String(x.dam).replace(/\s*\n\s*/g,' ')}
function cardHTML(c){
 const r=record(c.id),n=r.copies.length,e=escapeHtml;
 const links=uniq([...(c.issuerUrls||[]),c.url].map(safeUrl).filter(Boolean)).slice(0,8);
 let venues=(c.venues||[]).map(v=>'<p class="pre"><b>'+e(v.place)+'</b><br>'+e(v.address)+(v.hours?'<br>'+e(v.hours):'')+'</p>').join('');
 if(!venues&&c.kind!=='historical')venues='<p class="pre">'+e([c.place,c.address,c.hours].filter(Boolean).join('\n')||'受取方法は発行元へ確認')+'</p>';
 if(c.kind==='standard'&&venues&&c.venueNote)venues+='<details><summary>元資料の配布条件・その他の窓口</summary><p class="pre">'+e([c.place,c.address,c.hours].filter(Boolean).join('\n'))+'</p></details>';
 if(c.kind==='historical')venues='<p class="tiny">旧住所は現地案内に使わず、現在の配布は発行元で確認してください。</p>';
 return '<article class="card" data-id="'+e(c.id)+'"><header><div><div class="tiny">'+e(c.pref)+' ・ '+e(c.category)+'</div><div class="name">'+e(cardName(c))+'</div>'+(c.version?'<div class="tiny">'+e(c.version==='未確認'?c.version:/^\d/.test(c.version)?'Ver. '+c.version:c.version)+'</div>':'')+'</div><span class="status '+(n?'owned':'')+'">'+(n?'✓ 持ってる':'持ってない')+'</span></header>'+
 (c.review&&(c.kind!=='standard'||c.review!=='配布先・最新状況を要確認')?'<span class="flag">'+e(c.review)+'</span>':'')+
 '<details><summary>配布場所・公式情報</summary>'+venues+(links.length?'<p class="tiny">'+links.map((u,i)=>'<a target="_blank" rel="noopener" href="'+e(u)+'">'+(i?'関連資料 '+(i+1):'公式情報')+' ↗</a>').join('　')+'</p>':'')+'</details>'+
 '<div class="row"><button class="primary" data-act="add">＋ 入手を記録</button><button data-act="note">'+(r.note?'メモを編集':'メモ')+'</button></div>'+
 (r.note?'<p class="pre">📝 '+e(r.note)+'</p>':'')+
 (n?'<details><summary>入手記録</summary>'+r.copies.map((x,i)=>'<div class="entry"><b>'+e(x.method)+'</b>'+(x.giver?' ・ '+e(x.giver):'')+(x.date?' ・ '+e(x.date):'')+(x.memo?'<div class="pre">'+e(x.memo)+'</div>':'')+'<div class="row"><button data-act="edit" data-index="'+i+'">編集</button><button class="danger" data-act="delete" data-index="'+i+'">削除</button></div></div>').join('')+'</details>':'')+'</article>';
}
function render(keep=false){
 const pref=$('pref').value,kind=$('category').value,q=norm($('query').value).split(/\s+/).filter(Boolean);
 let scope=[...cards,...state.custom].filter(c=>(!pref||c.prefectures.includes(pref))&&(!kind||c.kind===kind));
 let self=0,gift=0;
 for(const c of scope){const entries=record(c.id).copies;if(entries.some(x=>x.method==='自分で'))self++;else if(entries.length)gift++}
 const count=scope.length;
 $('scope').textContent=(pref||'全国')+'の収集率';
 $('selfBar').style.width=(count?100*self/count:0)+'%';$('giftBar').style.width=(count?100*gift/count:0)+'%';
 $('selfCount').textContent='自分で '+self;$('giftCount').textContent='お土産 '+gift;
 $('rate').textContent=(self+gift)+' / '+count+' 種類（'+(count?Math.round(100*(self+gift)/count):0)+'%）';
 $('meter').setAttribute('aria-label',[$('selfCount').textContent,$('giftCount').textContent,$('rate').textContent].join('、'));
 selection=scope.filter(c=>{const r=record(c.id);if(filter==='owned'&&!r.copies.length||filter==='missing'&&r.copies.length)return false;
  if(!q.length)return true;
  const hay=norm([c.dam,c.pref,c.category,c.version,c.system,c.river,c.place,c.address,c.review,...(c.venues||[]).map(v=>v.place+' '+v.address)].join(' '));
  return q.every(t=>hay.includes(t));
 });
 const limit=keep?Math.max(32,page):32;
 $('list').innerHTML=selection.length?'':'<p class="empty">該当するカードはありません。</p>';
 page=0;more(limit);
}
function more(amount=32){$('list').insertAdjacentHTML('beforeend',selection.slice(page,page+amount).map(cardHTML).join(''));page+=amount;$('more').hidden=page>=selection.length}
function dialog(title,body,fn){
 $('dialogTitle').textContent=title;$('fields').innerHTML=body;saveAction=fn;
 if(!$('dialog').open)$('dialog').showModal();
}
$('form').onsubmit=e=>{e.preventDefault();if(saveAction?.())$('dialog').close()};
$('cancel').onclick=()=>$('dialog').close();
function openEntry(c,i){
 const r=record(c.id),v=i==null?{}:r.copies[i],e=escapeHtml;
 const people=uniq(Object.values(state.records).flatMap(x=>x.copies.map(y=>y.giver)).filter(Boolean)).slice(0,150);
 dialog(i==null?'入手を記録':'入手記録を編集',
 '<p class="tiny">'+e(cardName(c))+'</p><label for="method">入手方法</label><select id="method"><option>自分で</option><option '+(v.method==='お土産'?'selected':'')+'>お土産</option></select><div id="giftField"><label for="giver">くれた人（任意）</label><input id="giver" list="people" maxlength="80" autocomplete="off" value="'+e(v.giver||'')+'"><datalist id="people">'+people.map(x=>'<option value="'+e(x)+'"></option>').join('')+'</datalist></div><label for="memo">メモ（任意）</label><textarea id="memo" maxlength="1200">'+e(v.memo||'')+'</textarea>',()=>{
   if(r.copies.length>=200&&i==null){notice('このカードの記録が上限に達しました。');return false}
   const copies=r.copies.slice(),method=$('method').value;
   const entry={id:v.id||newId(),date:v.date||today(),method,giver:method==='お土産'?text($('giver').value,80):'',memo:text($('memo').value,1200)};
   if(i==null)copies.push(entry);else copies[i]=entry;
   const ok=replace(c.id,{...r,copies});if(ok)notice('記録を保存しました');return ok;
 });
 $('method').onchange=()=>$('giftField').hidden=$('method').value!=='お土産';$('method').onchange();
}
$('list').onclick=e=>{
 const b=e.target.closest('button[data-act]');if(!b)return;
 const id=b.closest('article').dataset.id,c=selection.find(x=>x.id===id);if(!c)return;
 const r=record(id),i=Number(b.dataset.index);
 if(b.dataset.act==='add')openEntry(c,null);
 if(b.dataset.act==='edit'&&r.copies[i])openEntry(c,i);
 if(b.dataset.act==='delete'&&r.copies[i]&&confirm('この入手記録を削除しますか？'))replace(id,{...r,copies:r.copies.filter((_,j)=>i!==j)});
 if(b.dataset.act==='note')dialog('カードのメモ','<label for="note">'+escapeHtml(cardName(c))+'</label><textarea id="note" maxlength="2000">'+escapeHtml(r.note)+'</textarea>',()=>replace(id,{...r,note:text($('note').value)}));
};
$('addCustom').onclick=()=>dialog('一覧にないカードを追加','<label for="cname">カード名</label><input id="cname" required maxlength="90"><label for="cpref">都道府県</label><select id="cpref" required><option value="">選択してください</option>'+options+'</select><label for="cversion">バージョン・記念名（任意）</label><input id="cversion" maxlength="100"><label for="cinfo">補足（任意）</label><textarea id="cinfo" maxlength="1200"></textarea>',()=>{
 const dam=text($('cname').value,90),pref=$('cpref').value,version=text($('cversion').value,100);
 if(!dam||!prefs.includes(pref)||state.custom.length>=2000)return false;
 const custom={id:'custom-'+newId(),dam,pref,prefectures:[pref],version,category:'自分で追加',kind:'custom',review:text($('cinfo').value,1200)};
 if(!persist({...state,custom:[...state.custom,custom]}))return false;
 $('pref').value=pref;$('category').value='custom';$('query').value='';setFilter('all');show(false);notice('カードを追加しました');return true;
});
$('pref').insertAdjacentHTML('beforeend',options);
function setFilter(value){filter=value;for(const b of $('filters').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));render()}
$('filters').onclick=e=>{const b=e.target.closest('button[data-filter]');if(b)setFilter(b.dataset.filter)};
$('pref').onchange=$('category').onchange=$('query').oninput=()=>render();$('more').onclick=()=>more();
function show(settings){$('catalog').hidden=settings;$('settings').hidden=!settings;$('home').setAttribute('aria-pressed',String(!settings));$('settingsButton').setAttribute('aria-pressed',String(settings));scrollTo(0,0)}
$('home').onclick=()=>show(false);$('settingsButton').onclick=()=>show(true);
addEventListener('scroll',()=>$('top').hidden=scrollY<380,{passive:true});$('top').onclick=()=>scrollTo({top:0,behavior:'smooth'});
$('export').onclick=()=>{
 const url=URL.createObjectURL(new Blob([JSON.stringify({app:APP,version:1,date:today(),...state},null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='damcard-backup-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
};
$('restore').onclick=()=>$('backup').click();
$('backup').onchange=async()=>{
 const f=$('backup').files?.[0];$('backup').value='';if(!f)return;
 try{
  if(f.size>10*1024*1024)throw Error('large');
  const raw=JSON.parse(await f.text());
  if(!isObject(raw)||![APP,'ダムカード手帳'].includes(raw.app)||!isObject(raw.records??raw.state??raw.data))throw Error('format');
  const incoming=normalizeState({records:raw.records??raw.state??raw.data,custom:raw.custom});
  const records={...state.records};
  for(const [id,r] of Object.entries(incoming.records)){
   const old=record(id),copies=[...old.copies],seen=new Set(copies.map(x=>x.id));
   for(const x of r.copies)if(!seen.has(x.id)){seen.add(x.id);copies.push(x)}
   records[id]={copies:copies.slice(0,200),note:old.note||r.note};
  }
  const custom=[...new Map([...incoming.custom,...state.custom].map(x=>[x.id,x])).values()];
  if(confirm('今ある記録を消さず、バックアップを追加しますか？')&&persist({records,custom}))notice('バックアップを読み込みました');
 }catch{notice('ダムカード手帳のバックアップを読み込めませんでした。')}
};
async function init(){
 try{
  const r=await fetch('./dams.json');if(!r.ok)throw Error('data');
  const data=await r.json();
  if(!Array.isArray(data.cards)||!data.cards.length)throw Error('empty');
  cards=data.cards;
  $('dataInfo').textContent=data.updated+' ・ '+cards.length+'種類収録（旧資料を含む）';
  render();
  if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
 }catch{$('list').innerHTML='<p class="empty">カード一覧を読み込めません。GitHub PagesのURLで開き、dams.jsonが同じ場所にあるか確認してください。</p>'}
 finally{$('list').setAttribute('aria-busy','false')}
}
init();

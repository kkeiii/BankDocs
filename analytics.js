/* BankDocs v1.1 — local, opt-in telemetry for controlled usability tests.
   No backend, network requests or personal/bank data. */
(function(root){
  'use strict';
  const KEY='bankdocs-study-v1';
  const ALLOWED=new Set(['order_attempt','validation_error','duplicate_blocked','order_accepted','document_ready','document_failed','retry_started','download_started']);
  function summarize(events){
    const accepted=new Map(), ready=new Map(), failed=new Set(), downloads=new Set(), retries=new Set();
    let attempts=0, validation=0, duplicates=0;
    for(const e of events){
      if(e.name==='order_attempt') attempts++;
      if(e.name==='validation_error') validation++;
      if(e.name==='duplicate_blocked') duplicates++;
      if(e.name==='order_accepted'&&e.orderId&&!accepted.has(e.orderId)) accepted.set(e.orderId,e);
      if(!accepted.has(e.orderId))continue;
      if(e.name==='document_ready'&&!ready.has(e.orderId))ready.set(e.orderId,e);
      if(e.name==='document_failed')failed.add(e.orderId);
      if(e.name==='download_started'&&ready.has(e.orderId))downloads.add(e.orderId);
      if(e.name==='retry_started')retries.add(e.orderId);
    }
    const durations=[...ready].map(([id,e])=>Math.max(0,e.at-accepted.get(id).at)/1000).sort((a,b)=>a-b);
    const mid=Math.floor(durations.length/2);
    const median=durations.length?(durations.length%2?durations[mid]:(durations[mid-1]+durations[mid])/2):null;
    return {attempts,validation,duplicates,accepted:accepted.size,ready:ready.size,downloadStarted:downloads.size,
      failed:failed.size,retried:retries.size,medianReadySeconds:median,
      downloadRate:accepted.size?downloads.size/accepted.size:null};
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={summarize};return;}
  let runs=[],activeId=null;
  try {const saved=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(saved))runs=saved;
    activeId=sessionStorage.getItem(KEY+'-active');}catch{}
  const active=()=>runs.find(r=>r.id===activeId && !r.finishedAt);
  let storageWarning=false;
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(runs));sessionStorage.setItem(KEY+'-active',activeId||'');}catch{storageWarning=true;}}
  const panel=document.createElement('section');
  panel.className='panel tech'; panel.id='study-panel';
  panel.innerHTML='<details><summary style="cursor:pointer;font-weight:650">Аналитика тестового прогона</summary>'+
    '<p class="note">Добровольный учебный режим. События остаются в этом браузере; данные счетов, имена и контакты не сохраняются. Метрики не являются банковской статистикой.</p>'+
    '<label class="field" for="study-phase">Этап исследования</label><select class="control" id="study-phase"><option value="baseline">До улучшения (baseline)</option><option value="followup">После улучшения (follow-up)</option></select>'+
    '<div class="controls"><button class="btn secondary" id="study-start">Начать новый прогон</button><button class="btn subtle" id="study-stop">Завершить прогон</button><button class="btn subtle" id="study-export">Экспорт JSON</button></div>'+
    '<p class="notice" id="study-state" role="status">Прогон не начат</p><div id="study-stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px"></div>'+
    '<p class="note">Конверсия = уникальные заказы с начатым скачиванием / принятые заказы. Нажатие скачивания не подтверждает, что файл реально сохранён. Медиана времени — от принятия до первого READY, включая ожидание и повтор.</p></details>';
  const main=document.querySelector('main');
  main.insertBefore(panel,main.querySelector('.footer'));
  const $=id=>document.getElementById(id);
  function render(){
    const current=active(),recent=current||runs[runs.length-1];
    $('study-state').textContent=(current?'Идёт прогон '+current.id+' · '+current.phase:recent?'Последний завершённый прогон '+recent.id+' · '+recent.phase:'Прогон не начат')+(storageWarning?' · Хранилище недоступно; экспортируйте до закрытия страницы.':'');
    $('study-start').disabled=!!current;$('study-stop').disabled=!current;$('study-export').disabled=!runs.length;$('study-phase').disabled=!!current;
    const s=summarize(recent?.events||[]),fmt=n=>n===null?'—':(n*100).toFixed(0)+'%';
    const rows=[['Попытки заказа',s.attempts],['Принято',s.accepted],['Готово',s.ready],['Начато скачивание',s.downloadStarted],['Конверсия заказа',fmt(s.downloadRate)],['Ошибки ввода',s.validation],['Дубли блокированы',s.duplicates],['Заказы со сбоем',s.failed],['Повторены',s.retried],['Медиана до READY',s.medianReadySeconds===null?'—':s.medianReadySeconds.toFixed(2)+' с']];
    $('study-stats').replaceChildren(...rows.map(([label,value])=>{const box=document.createElement('div');box.className='order';const title=document.createElement('div');title.className='note';title.style.margin='0';title.textContent=label;const number=document.createElement('strong');number.style.fontSize='22px';number.textContent=value;box.append(title,number);return box;}));
  }
  $('study-start').addEventListener('click',()=>{if(active())return;activeId='run-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);runs.push({id:activeId,phase:$('study-phase').value,startedAt:Date.now(),events:[]});persist();render();});
  $('study-stop').addEventListener('click',()=>{const r=active();if(!r)return;r.finishedAt=Date.now();activeId=null;persist();render();});
  $('study-export').addEventListener('click',()=>{const data={schema:1,source:'local-controlled-test',exportedAt:new Date().toISOString(),runs:runs.map(r=>({...r,summary:summarize(r.events)}))};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='bankdocs-study-'+Date.now()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);});
  root.BankDocsMetrics={record(name,orderId=null){const r=active();if(!r||!ALLOWED.has(name))return;
    if(orderId&&name!=='order_accepted'&&!r.events.some(e=>e.name==='order_accepted'&&e.orderId===orderId))return;
    r.events.push({name,orderId:orderId||null,at:Date.now()});persist();render();}};
  render();
})(typeof globalThis!=='undefined'?globalThis:this);

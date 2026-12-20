(function(){
 'use strict';
 const form=document.getElementById('serviceForm'),ids=['request-service','request-equipment','request-contact','request-send'],panels=ids.map(id=>document.getElementById(id)),links=[...document.querySelectorAll('.request-route a')],previous=document.getElementById('requestPrevious'),next=document.getElementById('requestNext'),hint=document.getElementById('requestStepHint');
 const actions=document.querySelector('.request-step-actions'),submit=document.getElementById('btnSubmit'),mobile=matchMedia('(max-width:760px)'),submitHome=document.createComment('submit button position');submit.before(submitHome);
 let current=0,attempted=new Set(),lastHint='';
 function layoutActions(){if(mobile.matches){if(submit.parentNode!==actions)actions.append(submit);submit.hidden=current!==3;}else{if(submit.previousSibling!==submitHome)submitHome.after(submit);submit.hidden=false;}}
 function focusMissing(step){const issue=issues(step)[0],field=issue&&document.getElementById(issue.id);if(!field){hint.focus({preventScroll:true});return;}const extra=field.closest('details');if(extra)extra.open=true;field.focus({preventScroll:true});field.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 const value=id=>document.getElementById(id).value.trim();
 const fieldNames={quantity:'จำนวนอุปกรณ์ (จำนวนเต็ม 1–9,999)',detail:'อาการหรือรายละเอียด',name:'ชื่อผู้ติดต่อ',phone:'เบอร์โทรศัพท์ที่ถูกต้อง',address:'ที่อยู่หรือพิกัดหน้างาน',preferDate:'วันที่สะดวก (วันนี้หรือวันถัดไป)',brandCustom:'ยี่ห้ออุปกรณ์',modelCustom:'รุ่นอุปกรณ์',coordinator:'ผู้ประสานงานสำรอง'};
 function issues(step){
  if(step===3)return [0,1,2].flatMap(issues);
  const missing=[];
  if(step===1&&typeof RequestPhotos!=='undefined'&&RequestPhotos.busy())missing.push({id:'modelPhotos',text:'รอเตรียมรูปให้เสร็จ'});
  if(step===0&&!form.querySelector('input[name="service"]:checked'))missing.push({id:'s1',text:'เลือกบริการอย่างน้อย 1 รายการ'});
  for(const field of panels[step].querySelectorAll('input,select,textarea')){
   if(field.disabled||!field.willValidate||field.type==='checkbox')continue;
   let invalid=!field.validity.valid;
   if(['name','detail'].includes(field.id)&&!field.value.trim())invalid=true;
   if(field.id==='phone'&&!validServicePhone(field.value.trim()))invalid=true;
   if(field.id==='address')invalid=!field.value.trim()&&!selectedServicePoint();
   if(field.id==='preferDate'&&field.value&&field.value<localServiceDate())invalid=true;
   if(invalid)missing.push({id:field.id,text:fieldNames[field.id]||field.labels?.[0]?.textContent.trim()||'ข้อมูลที่ถูกต้อง'});
  }
  return missing;
 }
 function review(){
  const host=document.getElementById('requestReview'),services=[...form.querySelectorAll('input[name="service"]:checked')].map(input=>input.value),payload=buildServicePayload(new FormData(form),services);
  host.replaceChildren();
  const groups=[['บริการที่ต้องการ',[['บริการ',services.join(', ')||'ยังไม่เลือกบริการ']]],['ข้อมูลอุปกรณ์',[['จำนวน',value('quantity')+' เครื่อง'],['รายละเอียด',value('detail')],['ยี่ห้อ / รุ่น',[payload.brand,payload.model].filter(v=>v!=='-').join(' / ')||'ให้ทีมงานช่วยตรวจสอบ']]],['ผู้ติดต่อและสถานที่',[['ชื่อผู้ติดต่อ',value('name')],['เบอร์โทรศัพท์',value('phone')],['สถานที่',payload.address],...(value('coordinator')?[['ผู้ประสานงานสำรอง',value('coordinator')]]:[]),...(value('preferDate')||value('preferTime')?[['วันเวลาที่สะดวก',[value('preferDate'),value('preferTime')].filter(Boolean).join(' · ')]]:[])]]];
  groups.forEach(([title,rows],index)=>{
   const section=document.createElement('section'),heading=document.createElement('h3'),edit=document.createElement('button'),dl=document.createElement('dl');heading.textContent=title;edit.type='button';edit.className='text-button';edit.textContent='แก้ไข';edit.setAttribute('aria-label','แก้ไข'+title);edit.onclick=()=>goTo(index);section.append(heading,edit);
   rows.forEach(([label,value])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;dl.append(dt,dd);});section.append(dl);
   if(index===2&&selectedServicePoint()){const point=selectedServicePoint(),a=document.createElement('a');a.href='https://www.openstreetmap.org/?mlat='+point.lat+'&mlon='+point.lng+'#map=17/'+point.lat+'/'+point.lng;a.target='_blank';a.rel='noopener';a.className='text-link';a.textContent='ดูตำแหน่งหน้างาน ↗';section.append(a);}
   host.append(section);
  });if(typeof RequestPhotos!=='undefined')RequestPhotos.previews(host);
 }
 function refresh(){
  const all=panels.map((_,i)=>issues(i));
  links.forEach((link,index)=>{
   const complete=all[index].length===0;link.classList.toggle('is-complete',complete);link.classList.toggle('is-current',index===current);link.classList.toggle('is-incomplete',attempted.has(index)&&!complete);
   if(index===current)link.setAttribute('aria-current','step');else link.removeAttribute('aria-current');
   const status=link.querySelector('small');status.textContent=complete?(index===3?'พร้อมส่ง':'✓ ครบแล้ว'):'ขาด '+all[index].length+' รายการ';link.setAttribute('aria-label','ขั้นตอนที่ '+(index+1)+' '+link.querySelector('.step-label').textContent+' · '+status.textContent);
   const missingIds=new Set(all[index].map(issue=>issue.id));if(index<3)for(const field of panels[index].querySelectorAll('input,select,textarea')){if(attempted.has(index)&&missingIds.has(field.id))field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');}
  });
  const missing=all[current],text=missing.length?'ยังขาด: '+missing.map(v=>v.text).join(' · '):(current===3?'ข้อมูลครบแล้ว ตรวจทานแล้วกดส่งคำขอได้เลย':'กรอกขั้นตอนนี้ครบแล้ว ไปขั้นตอนถัดไปได้เลย');
  if(text!==lastHint){hint.textContent=text;lastHint=text;}hint.classList.toggle('is-complete',!missing.length);hint.classList.toggle('is-error',attempted.has(current)&&!!missing.length);
  previous.hidden=current===0;next.hidden=current===3;next.textContent=current===2?'ตรวจทานข้อมูล →':'ขั้นตอนถัดไป →';
  layoutActions();document.querySelector('.request-card-heading .eyebrow').textContent='ขั้นตอนที่ '+(current+1)+' จาก 4';
  if(current===3)review();
 }
 function reveal(index,{focus=true}={}){
  current=index;panels.forEach((panel,i)=>panel.hidden=i!==index);refresh();
  if(index===2&&typeof serviceMap!=='undefined'&&serviceMap)requestAnimationFrame(()=>serviceMap.invalidateSize());
  if(focus){panels[index].focus({preventScroll:true});document.querySelector('.request-card').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});const route=links[index].closest('.request-route');route.scrollLeft=Math.max(0,links[index].offsetLeft-route.offsetLeft-8);}
 }
 function goTo(index){
  if(document.getElementById('btnSubmit').disabled)return false;
  index=Math.max(0,Math.min(3,index));
  if(index>current){for(let i=0;i<index;i++){if(issues(i).length){attempted.add(i);reveal(i);focusMissing(i);return false;}}}
  reveal(index);return true;
 }
 links.forEach((link,index)=>{const number=document.createElement('span'),label=document.createElement('span'),short=document.createElement('span'),status=document.createElement('small');number.className='step-number';number.textContent=String(index+1).padStart(2,'0');label.className='step-label';label.textContent=link.textContent.replace(/^\d+\s*/, '');short.className='step-short-label';short.textContent=['บริการ','อุปกรณ์','ผู้ติดต่อ','ส่งคำขอ'][index];short.setAttribute('aria-hidden','true');link.setAttribute('aria-label',link.textContent);link.replaceChildren(number,label,short,status);link.addEventListener('click',event=>{event.preventDefault();goTo(index);});});
 panels.forEach((panel,index)=>{panel.tabIndex=-1;panel.classList.add('request-step-panel');if(index<3){const legend=panel.querySelector('legend');legend.id='request-step-title-'+index;panel.setAttribute('aria-labelledby',legend.id);}else panel.setAttribute('aria-label','ตรวจทานและส่งคำขอ');});
 previous.addEventListener('click',()=>goTo(current-1));next.addEventListener('click',()=>goTo(current+1));
 form.addEventListener('submit',event=>{
  if(current!==3){event.preventDefault();event.stopImmediatePropagation();goTo(current+1);return;}
  for(let i=0;i<3;i++)if(issues(i).length){event.preventDefault();event.stopImmediatePropagation();attempted.add(i);reveal(i);hint.focus({preventScroll:true});return;}
 },true);
 form.addEventListener('reset',()=>{attempted.clear();setTimeout(()=>reveal(0,{focus:false}),0);});
 mobile.addEventListener('change',refresh);document.body.classList.add('service-wizard-active');document.documentElement.classList.add('service-request-page');
 window.ServiceRequestWizard={refresh,goTo,current:()=>current};
 reveal(0,{focus:false});
})();

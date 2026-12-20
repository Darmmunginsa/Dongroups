(function(){
 'use strict';
 const form=document.getElementById('serviceForm'),enabled=window.SERVICE_CONFIG?.photosEnabled===true;
 const labels={model:'ป้ายรุ่น / Serial Number',symptom:'อาการ / หน้าจอแจ้งเตือน'},items={model:[],symptom:[]};
 let processing=false,locked=false,uploadCache=null,capabilitiesVerified=false;
 const groups=[...document.querySelectorAll('[data-photo-group]')];if(!enabled){const note=document.querySelector('.ads-upload-note p');if(note)note.textContent='ส่งรูปป้ายรุ่นหรืออาการผ่าน LINE พร้อมแจ้งชื่อผู้ติดต่อหรือเลขอ้างอิงคำขอได้เลย';}
 const notify=()=>form.dispatchEvent(new Event('request-photos-change'));
 function message(group,text){document.getElementById(group+'PhotoStatus').textContent=text;}
 // Photo IDs identify attachments; they are not passwords or access tokens.
 function photoId(){
  const api=globalThis.crypto;
  if(typeof api?.randomUUID==='function')return api.randomUUID();
  const bytes=new Uint8Array(16);
  if(typeof api?.getRandomValues==='function')api.getRandomValues(bytes);
  else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);
  bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
 }
 function signature(){return Object.entries(items).flatMap(([group,photos])=>photos.map(p=>group+':'+p.id)).join('|');}
 function all(){return Object.entries(items).flatMap(([group,photos])=>photos.map(photo=>({...photo,group})));}
 function render(){
  for(const group of Object.keys(items)){
   const host=document.getElementById(group+'PhotoList');host.replaceChildren();
   document.getElementById(group+'PhotoCount').textContent=items[group].length+' / 2 รูป';
   for(const photo of items[group]){
    const card=document.createElement('div'),preview=document.createElement('button'),image=document.createElement('img'),remove=document.createElement('button');card.className='request-photo-card';
    preview.type='button';preview.className='request-photo-preview';preview.setAttribute('aria-label','ดูรูป '+labels[group]);image.src=photo.dataUrl;image.alt=labels[group];preview.append(image);preview.onclick=()=>{const dialog=document.getElementById('requestPhotoPreview');dialog.querySelector('img').src=photo.dataUrl;dialog.querySelector('img').alt=labels[group];dialog.showModal();};
    remove.type='button';remove.className='request-photo-remove';remove.textContent='ลบรูป';remove.disabled=locked||processing;remove.onclick=()=>{if(locked||processing)return;items[group]=items[group].filter(p=>p.id!==photo.id);uploadCache=null;message(group,'ลบรูปแล้ว');render();notify();};card.append(preview,remove);host.append(card);
   }
   document.querySelectorAll('[data-photo-add="'+group+'"]').forEach(button=>button.disabled=locked||processing||items[group].length>=2);
  }
 }
 async function compress(file){
  if(!file||file.size===0||file.size>20*1024*1024)throw Error('เลือกรูปขนาดไม่เกิน 20 MB');
  if(!/^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(file.type)&&!(/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)&&!file.type))throw Error('กรุณาเลือกไฟล์รูป JPG, PNG, WebP หรือรูปจากกล้อง');
  const url=URL.createObjectURL(file),image=new Image();
  try{
   await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือเลือกเป็น JPG / PNG'));image.src=url;});
   if(!image.naturalWidth||image.naturalWidth*image.naturalHeight>60000000)throw Error('รูปมีขนาดใหญ่เกินไป กรุณาเลือกรูปที่เล็กลง');
   const canvas=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
   let blob;for(const quality of [.82,.7,.55,.4]){blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=750000)break;}
   if(!blob||blob.size>750000)throw Error('ย่อรูปนี้ไม่สำเร็จ กรุณาถ่ายใหม่หรือเลือกรูปอื่น');
   const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('อ่านรูปไม่สำเร็จ'));reader.readAsDataURL(blob);});
   return {id:photoId(),dataUrl,size:blob.size,width:canvas.width,height:canvas.height};
  }finally{URL.revokeObjectURL(url);}
 }
 async function select(group,files){
  if(!enabled||locked||processing||!files.length)return;
  if(files.length+items[group].length>2){message(group,'กลุ่มนี้แนบได้ไม่เกิน 2 รูป ลบรูปเดิมก่อนเพิ่มได้');return;}
  processing=true;message(group,'กำลังเตรียมและย่อรูป…');render();notify();let errors=[];
  try{for(const file of files){try{items[group].push(await compress(file));uploadCache=null;}catch(error){errors.push(error.message);}}}
  finally{processing=false;message(group,errors.length?errors.join(' · '):'แนบรูปแล้ว '+items[group].length+' รูป');render();notify();}
 }
 for(const section of groups){const group=section.dataset.photoGroup;section.hidden=!enabled;if(!enabled)continue;
  section.querySelectorAll('[data-photo-add]').forEach(button=>button.onclick=()=>document.getElementById(button.dataset.photoInput).click());
  section.querySelectorAll('input[type=file]').forEach(input=>input.addEventListener('change',()=>{const files=[...input.files];input.value='';select(group,files);}));
 }
 async function attach(payload,signal){
  const photos=all();if(!photos.length)return payload;
  if(processing)throw Error('รูปกำลังเตรียมอยู่ กรุณารอสักครู่');
  if(!enabled||!window.SERVICE_CONFIG.photoUploadEndpoint)throw Error('ยังส่งรูปไม่ได้ ข้อมูลและรูปยังอยู่ครบ กรุณาติดต่อทีมงานก่อนส่งซ้ำ');
  const reference=serviceReferenceFrom(payload),key=reference+'|'+signature();let received;
  if(uploadCache?.key===key)received=uploadCache.photos;
  else{
   if(!capabilitiesVerified){const capabilityUrl=new URL(window.SERVICE_CONFIG.photoUploadEndpoint);capabilityUrl.searchParams.set('action','servicePhotoCapabilities');const check=await fetch(capabilityUrl.href,{method:'GET',mode:'cors',signal});if(!check.ok||check.type==='opaque')throw Error('ยังเปิดรับรูปไม่ได้ กรุณาลองใหม่ภายหลัง');const capability=await check.json();if(capability.ok!==true||capability.photoUpload!==true||capability.version!==1)throw Error('ยังเปิดรับรูปไม่ได้ กรุณาติดต่อทีมงาน');capabilitiesVerified=true;}
   const response=await fetch(window.SERVICE_CONFIG.photoUploadEndpoint,{method:'POST',mode:'cors',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action:'serviceRequestPhotos',reference,photos:photos.map(({id,group,dataUrl})=>({id,group,dataUrl}))}),signal});
   if(!response.ok||response.type==='opaque')throw Error('ยังยืนยันการส่งรูปไม่ได้ รูปและข้อมูลยังอยู่ครบ กรุณาลองอีกครั้ง');
   const result=await response.json();
   if(result.ok!==true||result.reference!==reference||!Array.isArray(result.photos)||result.photos.length!==photos.length)throw Error('ส่งรูปยังไม่ครบ กรุณาลองอีกครั้ง ข้อมูลเดิมยังอยู่ครบ');
   const seen=new Set();for(const photo of result.photos){if(seen.has(photo.id)||!photos.some(p=>p.id===photo.id&&p.group===photo.group)||!/^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+\/view$/.test(photo.url))throw Error('ยังตรวจสอบรูปที่ส่งไม่ได้ กรุณาลองอีกครั้ง');seen.add(photo.id);}
   received=result.photos;uploadCache={key,photos:received};
  }
  return {...payload,detail:payload.detail+'\n\nรูปประกอบคำขอ:\n'+received.map(photo=>labels[photo.group]+': '+photo.url).join('\n')};
 }
 function previews(host,print=false){if(!enabled||!all().length)return;const section=document.createElement('section');section.className=print?'request-print-photos':'request-review-photos';const title=document.createElement('h3');title.textContent='รูปประกอบคำขอ';section.append(title);for(const photo of all()){const figure=document.createElement('figure'),image=document.createElement('img'),caption=document.createElement('figcaption');image.src=photo.dataUrl;image.alt=labels[photo.group];caption.textContent=labels[photo.group];figure.append(image,caption);section.append(figure);}host.append(section);}
 function reset(){if(locked)return;items.model=[];items.symptom=[];uploadCache=null;for(const group of Object.keys(items))message(group,'');render();notify();}
 form.addEventListener('reset',reset);
 if(enabled){const dialog=document.createElement('dialog');dialog.id='requestPhotoPreview';const close=document.createElement('button'),image=document.createElement('img');close.type='button';close.textContent='ปิดรูป';close.onclick=()=>dialog.close();dialog.append(close,image);document.body.append(dialog);}
 window.RequestPhotos={busy:()=>processing,signature,attach,previews,counts:()=>({model:items.model.length,symptom:items.symptom.length}),setLocked(value){locked=value;render();}};
 render();
})();

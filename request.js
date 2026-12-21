async function sendServiceRequest(payload,config,signal,fetcher=fetch){
 if(!config?.endpoint)throw new Error('Missing endpoint');
 const confirmed=config.responseMode==='confirmed-json';
 const headers={'Content-Type':'text/plain;charset=UTF-8'};
 const response=await fetcher(config.endpoint,{method:'POST',mode:confirmed?'cors':'no-cors',headers,body:JSON.stringify(payload),signal});
 if(!confirmed||response.type==='opaque')return {confirmed:false};
 if(!response.ok)throw new Error('Request rejected');
 const ack=await response.json();
 if(ack?.ok!==true||typeof ack.requestId!=='string'||!ack.requestId.trim())throw new Error('No confirmed receipt');
 return {confirmed:true,requestId:ack.requestId};
}
'use strict';
const serviceForm=document.getElementById('serviceForm');const submitButton=document.getElementById('btnSubmit');const formError=document.getElementById('formError');
let serviceReady=false,readyToastTimer,readyInputTimer,serviceReference="",serviceReferenceFingerprint="";
function localServiceDate(now=new Date()){const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const get=type=>parts.find(part=>part.type===type).value;return `${get('year')}-${get('month')}-${get('day')}`;}
function validServicePhone(value){return /^\+?[\d\s().-]+$/.test(value)&&value.replace(/\D/g,'').length>=9&&value.replace(/\D/g,'').length<=15;}
function validServiceCoordinates(lat,lng){return String(lat??'').trim()!==''&&String(lng??'').trim()!==''&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))&&Math.abs(Number(lat))<=90&&Math.abs(Number(lng))<=180;}
function buildServicePayload(form,services,now=new Date()){const get=key=>{const value=String(form.get(key)??'').trim();return value==='__other__'&&['brand','model'].includes(key)?String(form.get(key+'Custom')??'').trim()||'ไม่ระบุ':value||'-';};return {timestamp:now.toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}),name:get('name'),phone:get('phone'),services:services.join(', '),brand:get('brand'),model:get('model'),detail:`จำนวน ${get('quantity')} เครื่อง · ${get('detail')}`,address:String(form.get('address')??'').trim()||(validServiceCoordinates(form.get('lat'),form.get('lng'))?'ตามตำแหน่งหน้างานที่แนบ':'-'),lat:get('lat'),lng:get('lng'),mapLink:get('mapLink'),preferDate:get('preferDate'),preferTime:get('preferTime'),coordinator:get('coordinator'),status:'รอดำเนินการ'};}
// A tracking reference is attached to the existing detail field; it is not a server receipt.
function createServiceReference(){
 const bytes=new Uint8Array(6);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(bytes);else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);
 return 'DN-'+localServiceDate().replaceAll('-','')+'-'+[...bytes].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
}
function prepareServiceReference(payload){
 const {timestamp,...content}=payload,fingerprint=JSON.stringify({...content,photoSignature:typeof RequestPhotos==='undefined'?'':RequestPhotos.signature()});
 if(!serviceReference||fingerprint!==serviceReferenceFingerprint){serviceReference=createServiceReference();serviceReferenceFingerprint=fingerprint;}
 return {...payload,detail:'เลขอ้างอิงคำขอ: '+serviceReference+'\n'+payload.detail};
}
function serviceReferenceFrom(payload){return /^เลขอ้างอิงคำขอ: (DN-\d{8}-[A-F0-9]{12})\n/.exec(payload.detail||'')?.[1]||'';}
function serviceContactText(payload){return ['ขอประเมินบริการเปลี่ยนแบตเตอรี่ / ดูแล UPS',`ผู้ติดต่อ: ${payload.name}`,`โทร: ${payload.phone}`,`บริการ: ${payload.services}`,`เครื่อง: ${payload.brand} / ${payload.model}`,payload.detail,`สถานที่: ${payload.address}`,payload.mapLink!=='-'?`แผนที่: ${payload.mapLink}`:'',payload.preferDate!=='-'?`วันที่สะดวก: ${payload.preferDate} ${payload.preferTime==='-'?'':payload.preferTime}`:''].filter(Boolean).join('\n');}
function showServiceHandoff(payload){document.getElementById('handoffText').value=serviceContactText(payload);document.getElementById('serviceHandoff').hidden=false;document.getElementById('handoffStatus').textContent='คัดลอกรายละเอียด แล้วเปิด LINE เพื่อวางและส่งให้ทีมงานด้วยตนเอง';}

document.getElementById('preferDate').min=localServiceDate();
document.getElementById('copyServiceDetails').addEventListener('click',async()=>{const field=document.getElementById('handoffText');try{await navigator.clipboard.writeText(field.value);document.getElementById('handoffStatus').textContent='คัดลอกแล้ว เปิด LINE แล้ววางข้อความและกดส่งได้เลย';}catch{field.focus();field.select();document.getElementById('handoffStatus').textContent='กรุณาคัดลอกข้อความที่เลือกไว้ แล้วนำไปวางใน LINE';}});
for(const id of ['name','phone','detail','preferDate'])document.getElementById(id).addEventListener('input',event=>event.target.setCustomValidity(''));
for(const input of serviceForm.querySelectorAll('input[name="service"]'))input.addEventListener('change',()=>{document.getElementById('serviceError').hidden=true;input.removeAttribute('aria-invalid');});
serviceForm.addEventListener('invalid',event=>{const section=event.target.closest('.request-extra');if(section)section.open=true;},true);
serviceForm.addEventListener('submit',async event=>{
 event.preventDefault();if(submitButton.disabled||serviceForm.hidden)return;formError.hidden=true;document.getElementById('serviceHandoff').hidden=true;
 const services=[...serviceForm.querySelectorAll('input[name="service"]:checked')].map(input=>input.value);
 if(!services.length){document.getElementById('serviceError').hidden=false;const first=document.getElementById('s1');first.setAttribute('aria-describedby','serviceError');first.setAttribute('aria-invalid','true');first.focus();return;}
 for(const id of ['name','detail']){const field=document.getElementById(id);field.setCustomValidity(field.value.trim()?'':'กรุณากรอกข้อมูลนี้');}
 syncServiceAddressValidation();
 const phone=document.getElementById('phone');phone.setCustomValidity(validServicePhone(phone.value.trim())?'':'กรุณากรอกเบอร์โทรให้ถูกต้อง');
 const date=document.getElementById('preferDate');date.min=localServiceDate();date.setCustomValidity(date.value&&date.value<date.min?'กรุณาเลือกวันนี้หรือวันถัดไป':'');
 if(!date.checkValidity())document.getElementById('contactExtra').open=true;
 if(typeof RequestPhotos!=='undefined'&&RequestPhotos.busy()){formError.textContent='กำลังเตรียมรูป กรุณารอสักครู่';formError.hidden=false;return;}
 if(!serviceForm.reportValidity())return;
 let payload=prepareServiceReference(buildServicePayload(new FormData(serviceForm),services));submitButton.disabled=true;submitButton.textContent='กำลังส่งคำขอ…';serviceForm.setAttribute('aria-busy','true');hideServiceReadyToast();
 if(typeof RequestPhotos!=='undefined')RequestPhotos.setLocked(true);
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),typeof RequestPhotos!=='undefined'&&RequestPhotos.signature()?60000:20000);
 try{
  if(typeof RequestPhotos!=='undefined'){if(RequestPhotos.signature())submitButton.textContent='กำลังส่งรูปประกอบ…';payload=await RequestPhotos.attach(payload,controller.signal);submitButton.textContent='กำลังส่งคำขอ…';}
  const outcome=await sendServiceRequest(payload,window.SERVICE_CONFIG,controller.signal);
  showServiceSent(payload,outcome);
  if(outcome.confirmed){try{trackSiteEvent('service_request_confirmed',outcome.requestId);}catch{}}

 }catch(error){formError.textContent=error.name==='AbortError'?'ยังยืนยันผลการส่งไม่ได้ กรุณาติดต่อทีมงานก่อนส่งซ้ำ ข้อมูลที่กรอกยังอยู่ครบ':'ยังยืนยันการรับคำขอไม่ได้ กรุณาติดต่อทีมงานก่อนส่งซ้ำ ข้อมูลที่กรอกยังอยู่ครบ';formError.hidden=false;formError.tabIndex=-1;showServiceHandoff(payload);formError.focus();}
 finally{clearTimeout(timeout);if(typeof RequestPhotos!=='undefined')RequestPhotos.setLocked(false);submitButton.disabled=false;submitButton.textContent='ส่งคำขอแจ้งบริการ →';serviceForm.removeAttribute('aria-busy');}
});
document.getElementById('newRequest').addEventListener('click',()=>{serviceForm.reset();document.getElementById('successMsg').hidden=true;serviceForm.hidden=false;document.body.classList.add('service-wizard-active');document.querySelector('.request-route').hidden=false;document.querySelector('.request-card-heading').hidden=false;formError.hidden=true;document.getElementById('serviceHandoff').hidden=true;document.getElementById('sentRequestDetails').value='';document.getElementById('sentFollowup').open=false;clearServiceLocation();document.getElementById('s1').focus();});
let serviceMap,serviceMarker,leafletLoading,mapOpening,locationVersion=0,locationTimer;
const locationMessage=document.getElementById('locationDisplay');
const gpsButton=document.getElementById('btnGPS');
function syncServiceAddressValidation(){
 const address=document.getElementById('address'),hasPoint=!!selectedServicePoint();
 address.required=!hasPoint;address.setAttribute('aria-required',String(!hasPoint));
 address.setCustomValidity(address.value.trim()||hasPoint?'':'กรุณากรอกที่อยู่ หรือแนบตำแหน่งหน้างาน');
 updateServiceReadiness();
 document.getElementById('addressHelp').textContent=hasPoint?'แนบตำแหน่งแล้ว ไม่ต้องกรอกที่อยู่ เพิ่มชื่ออาคารหรือจุดสังเกตได้ถ้าต้องการ':'เลือกอย่างใดอย่างหนึ่ง: กรอกที่อยู่ หรือแนบตำแหน่งหน้างาน';
}
function locationBusy(busy){if(!busy){clearTimeout(locationTimer);locationTimer=null;}gpsButton.disabled=busy;gpsButton.setAttribute('aria-busy',String(busy));gpsButton.querySelector('span').textContent=busy?'กำลังหาตำแหน่ง…':'ใช้ตำแหน่งปัจจุบัน';}
function clearServiceLocation(){
 locationVersion++;locationBusy(false);
 for(const id of ['lat','lng','mapLink'])document.getElementById(id).value='';
 if(serviceMarker&&serviceMap){serviceMap.removeLayer(serviceMarker);serviceMarker=null;}
 document.getElementById('clearLocation').hidden=true;document.getElementById('locationResult').hidden=true;
 document.getElementById('locationLink').removeAttribute('href');
 document.getElementById('locationMapPanel').hidden=true;document.getElementById('loadMap').setAttribute('aria-expanded','false');
 locationMessage.textContent='หากอยู่หน้างาน กดใช้ตำแหน่งปัจจุบันแทนการกรอกที่อยู่ได้';
 syncServiceAddressValidation();
}
function selectedServicePoint(){const lat=document.getElementById('lat').value,lng=document.getElementById('lng').value;return validServiceCoordinates(lat,lng)?{lat:Number(lat),lng:Number(lng)}:null;}
function drawServiceMarker(point){
 if(!serviceMap)return;
 if(serviceMarker)serviceMarker.setLatLng([point.lat,point.lng]);
 else{serviceMarker=L.marker([point.lat,point.lng],{draggable:true,autoPan:true,title:'สถานที่รับบริการ'}).addTo(serviceMap);serviceMarker.on('dragend',()=>placeServiceMarker(serviceMarker.getLatLng()));}
}
function placeServiceMarker(position){
 const lat=Number(position.lat),lng=Number(position.lng);if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return false;
 locationVersion++;locationBusy(false);
 document.getElementById('lat').value=lat.toFixed(6);document.getElementById('lng').value=lng.toFixed(6);
 const link='https://www.openstreetmap.org/?mlat='+lat.toFixed(6)+'&mlon='+lng.toFixed(6)+'#map=17/'+lat.toFixed(6)+'/'+lng.toFixed(6);
 document.getElementById('mapLink').value=link;document.getElementById('locationLink').href=link;
 document.getElementById('locationResult').hidden=false;document.getElementById('clearLocation').hidden=false;
 locationMessage.textContent='พิกัด '+lat.toFixed(6)+', '+lng.toFixed(6)+' · ตรวจสอบว่าตรงกับหน้างานก่อนส่ง';
 syncServiceAddressValidation();drawServiceMarker({lat,lng});return true;
}
function loadLeaflet(){
 if(window.L)return Promise.resolve();if(leafletLoading)return leafletLoading;
 leafletLoading=new Promise((resolve,reject)=>{
  let style=document.getElementById('leafletStyle');if(!style){style=document.createElement('link');style.id='leafletStyle';style.rel='stylesheet';style.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';style.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';style.crossOrigin='anonymous';document.head.appendChild(style);}
  const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';script.crossOrigin='anonymous';
  const timer=setTimeout(()=>{script.remove();reject(new Error('Map library timeout'));},15000);
  script.onload=()=>{clearTimeout(timer);resolve();};script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('Map library unavailable'));};document.head.appendChild(script);
 }).catch(error=>{leafletLoading=null;throw error;});return leafletLoading;
}

async function openServiceMap(){
 const panel=document.getElementById('locationMapPanel'),button=document.getElementById('loadMap');panel.hidden=false;button.setAttribute('aria-expanded','true');
 if(serviceMap){serviceMap.invalidateSize();return true;}
 if(mapOpening)return mapOpening;
 button.disabled=true;const version=locationVersion;
 mapOpening=(async()=>{try{
  await loadLeaflet();
  const point=selectedServicePoint();
  serviceMap=L.map('map',{scrollWheelZoom:false}).setView(point?[point.lat,point.lng]:[13.7563,100.5018],point?17:12);
  const tiles=L.tileLayer(window.SERVICE_CONFIG?.tileUrl||'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(serviceMap);
  tiles.on('tileerror',()=>{if(!panel.hidden)locationMessage.textContent='ภาพแผนที่โหลดไม่ครบ พิกัดที่เลือกยังแนบอยู่ เปิดลิงก์แผนที่เพื่อตรวจสอบได้';});
  serviceMap.on('click',event=>placeServiceMarker(event.latlng));if(point)drawServiceMarker(point);serviceMap.invalidateSize();return true;
 }catch{
  panel.hidden=true;button.setAttribute('aria-expanded','false');
  if(version===locationVersion)locationMessage.textContent=selectedServicePoint()?'แนบพิกัดแล้ว แต่แผนที่โหลดไม่ได้ เปิดลิงก์ด้านบนเพื่อตรวจสอบได้':'แผนที่โหลดไม่ได้ ลองอีกครั้ง หรือกรอกที่อยู่และส่งคำขอได้';
  return false;
 }finally{button.disabled=false;mapOpening=null;}})();return mapOpening;
}
document.getElementById('loadMap').addEventListener('click',()=>openServiceMap());
gpsButton.addEventListener('click',()=>{
 if(gpsButton.disabled)return;
 if(globalThis.isSecureContext===false){locationMessage.textContent='ตำแหน่งต้องใช้หน้า HTTPS กรุณาเปิด https://www.dongroups.com/submit.html หรือกรอกที่อยู่แทน';return;}
 if(!navigator.geolocation){locationMessage.textContent='เบราว์เซอร์นี้ใช้ตำแหน่งไม่ได้ กรุณากรอกที่อยู่หรือเลือกตำแหน่งบนแผนที่เอง';return;}
 const version=++locationVersion;locationBusy(true);locationMessage.textContent='กำลังค้นหาตำแหน่งปัจจุบัน กรุณาอนุญาตให้เบราว์เซอร์ใช้ตำแหน่ง';
 const failed=error=>{if(version!==locationVersion)return;locationVersion++;locationBusy(false);locationMessage.textContent=error?.code===1?'ยังไม่ได้รับอนุญาตให้ใช้ตำแหน่ง เปิดสิทธิ์ตำแหน่งของเว็บไซต์และโทรศัพท์ หากเปิดใน LINE ให้เปิดหน้านี้ใน Chrome หรือ Safari แล้วลองอีกครั้ง หรือกรอกที่อยู่แทน':error?.code===3?'ค้นหาตำแหน่งนานเกินไป หากเปิดใน LINE ให้เปิดหน้านี้ใน Chrome หรือ Safari แล้วลองอีกครั้ง หรือกรอกที่อยู่ / เลือกบนแผนที่เอง':'เบราว์เซอร์ยังระบุตำแหน่งไม่ได้ เปิดตำแหน่งของโทรศัพท์แล้วลองใหม่ หรือกรอกที่อยู่ / เลือกบนแผนที่เอง';};
 locationTimer=setTimeout(()=>failed({code:3}),12000);
 try{navigator.geolocation.getCurrentPosition(async position=>{
  if(version!==locationVersion)return;
  if(!placeServiceMarker({lat:position.coords.latitude,lng:position.coords.longitude})){locationBusy(false);locationMessage.textContent='พิกัดไม่ถูกต้อง กรุณาลองอีกครั้ง';return;}
  const point=selectedServicePoint();await openServiceMap();if(point&&serviceMap&&!document.getElementById('locationMapPanel').hidden){const latest=selectedServicePoint();if(latest)serviceMap.setView([latest.lat,latest.lng],17);}
 },failed,{timeout:10000,maximumAge:60000,enableHighAccuracy:true});}catch(error){failed(error);}
});
document.getElementById('clearLocation').addEventListener('click',clearServiceLocation);
serviceForm.addEventListener('reset',()=>{clearServiceLocation();document.querySelectorAll('.request-extra').forEach(section=>section.open=false);});

document.getElementById('address').addEventListener('input',syncServiceAddressValidation);
syncServiceAddressValidation();

function hideServiceReadyToast(){clearTimeout(readyToastTimer);const toast=document.getElementById('serviceReadyToast');toast.hidden=true;toast.textContent='';}
function updateServiceReadiness({announce=true}={}){
 const value=id=>document.getElementById(id).value.trim();
 const ready=(typeof RequestPhotos==='undefined'||!RequestPhotos.busy())&&!!serviceForm.querySelector('input[name="service"]:checked')&&!!value('name')&&!!value('detail')&&validServicePhone(value('phone'))&&(!!value('address')||!!selectedServicePoint())&&(!value('preferDate')||value('preferDate')>=localServiceDate())&&[...serviceForm.elements].every(field=>field.disabled||!field.willValidate||field.validity.valid);
 document.getElementById('serviceReadyIndicator').hidden=!ready||serviceForm.hidden;
 if(!ready||serviceForm.hidden)hideServiceReadyToast();
 else if(!serviceReady&&announce&&!submitButton.disabled){
  const toast=document.getElementById('serviceReadyToast');toast.textContent='✓ ข้อมูลพร้อมส่ง';toast.hidden=false;
  readyToastTimer=setTimeout(hideServiceReadyToast,4500);
 }
 serviceReady=ready;if(window.ServiceRequestWizard)window.ServiceRequestWizard.refresh();return ready;
}
function scheduleServiceReadiness(){clearTimeout(readyInputTimer);readyInputTimer=setTimeout(()=>updateServiceReadiness(),200);}
serviceForm.addEventListener('input',scheduleServiceReadiness);
serviceForm.addEventListener('change',scheduleServiceReadiness);serviceForm.addEventListener('request-photos-change',scheduleServiceReadiness);
serviceForm.addEventListener('reset',()=>{clearTimeout(readyInputTimer);hideServiceReadyToast();document.getElementById('serviceReadyIndicator').hidden=true;setTimeout(()=>{serviceReady=false;updateServiceReadiness({announce:false});},0);});
updateServiceReadiness({announce:false});

function showServiceSent(payload,outcome){
 const confirmed=outcome.confirmed,view=document.getElementById('successMsg');
 renderServiceRequestPrint(payload,outcome);
 formError.hidden=true;document.getElementById('serviceHandoff').hidden=true;document.getElementById('serviceReadyIndicator').hidden=true;hideServiceReadyToast();
 serviceForm.hidden=true;document.body.classList.remove('service-wizard-active');document.querySelector('.request-route').hidden=true;document.querySelector('.request-card-heading').hidden=true;
 view.classList.toggle('awaiting-receipt',!confirmed);
 document.getElementById('sentState').textContent='หมายเลขอ้างอิงสำหรับติดตามคำขอ';
 document.getElementById('sentTitle').textContent=confirmed?'ส่งคำขอเรียบร้อยแล้ว':'ส่งข้อมูลคำขอแล้ว';
 document.getElementById('sentReference').value=serviceReferenceFrom(payload);document.getElementById('referenceCopyStatus').textContent='';
 document.getElementById('sentDescription').textContent=confirmed?'ขอบคุณครับ ระบบรับคำขอแล้ว ทีมงานจะติดต่อกลับเพื่อประเมินงานและยืนยันนัดหมาย':'ใช้หมายเลขอ้างอิงนี้สอบถามการรับคำขอและนัดหมายกับทีมงานผ่าน LINE หรือโทรได้เลย กรุณาตรวจสอบกับทีมงานก่อนส่งคำขอซ้ำ';
 const summary=document.getElementById('sentSummary');summary.replaceChildren();
 for(const text of ['ผู้ติดต่อ: '+payload.name,'เบอร์โทร: '+payload.phone,'บริการ: '+payload.services]){const line=document.createElement('p');line.textContent=text;summary.appendChild(line);}
 document.getElementById('sentRequestDetails').value=serviceContactText(payload);document.getElementById('sentFollowup').open=false;document.getElementById('sentCopyStatus').textContent='';
 view.hidden=false;view.tabIndex=-1;view.focus();view.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
}
document.getElementById('copySentDetails').addEventListener('click',async()=>{
 const field=document.getElementById('sentRequestDetails'),status=document.getElementById('sentCopyStatus');
 try{await navigator.clipboard.writeText(field.value);status.textContent='คัดลอกแล้ว นำไปวางใน LINE เพื่อสอบถามหรือติดตามได้เลย';}
 catch{field.closest('details').open=true;field.focus();field.select();status.textContent='กรุณาคัดลอกข้อความที่เลือก แล้วนำไปวางใน LINE';}
});

serviceForm.addEventListener('reset',()=>{serviceReference='';serviceReferenceFingerprint='';document.getElementById('sentReference').value='';document.getElementById('referenceCopyStatus').textContent='';});
document.getElementById('copySentReference').addEventListener('click',async()=>{const field=document.getElementById('sentReference'),status=document.getElementById('referenceCopyStatus');try{await navigator.clipboard.writeText(field.value);status.textContent='คัดลอกหมายเลขแล้ว นำไปแจ้งทีมงานใน LINE ได้เลย';}catch{field.focus();field.select();status.textContent='กรุณาคัดลอกหมายเลขที่เลือก แล้วนำไปแจ้งทีมงานใน LINE';}});

function servicePrintDetail(value){
 const text=String(value||'').replace(/^เลขอ้างอิงคำขอ: [^\n]+\n/,''),marker='\n\nรูปประกอบคำขอ:\n',at=text.lastIndexOf(marker);
 if(at<0)return text;
 const lines=text.slice(at+marker.length).trim().split('\n');
 return lines.length<=4&&lines.every(line=>/^(?:ป้ายรุ่น \/ Serial Number|อาการ \/ หน้าจอแจ้งเตือน): https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+\/view$/.test(line.trim()))?text.slice(0,at):text;
}
function renderServiceRequestPrint(payload,outcome){
 const doc=document.getElementById('requestPrintDocument');doc.replaceChildren();
 const header=document.createElement('header'),logo=document.createElement('img'),company=document.createElement('div'),name=document.createElement('strong'),contact=document.createElement('p'),title=document.createElement('h1'),reference=document.createElement('p');
 logo.src='assets/d-on-net-logo-small.webp';logo.alt='D On Net';name.textContent='บริษัท ดี ออน เน็ต จำกัด';contact.textContent='dongroups.com · โทร 065 262 9886 · LINE: donnet2026';company.append(name,contact);header.append(logo,company);title.textContent='สรุปคำขอแจ้งบริการ';reference.className='print-reference';reference.textContent='หมายเลขอ้างอิง: '+serviceReferenceFrom(payload);doc.append(header,title,reference);
 const rows=[['วันเวลาที่ส่ง',payload.timestamp],['สถานะ',outcome.confirmed?'ระบบรับคำขอแล้ว · รอทีมงานติดต่อกลับ':'ข้อมูลคำขอที่ส่งจากหน้าเว็บ'],['ผู้ติดต่อ',payload.name],['โทรศัพท์',payload.phone],['บริการที่ต้องการ',payload.services],['ยี่ห้อ / รุ่น',[payload.brand,payload.model].filter(v=>v&&v!=='-').join(' / ')||'ให้ทีมงานช่วยตรวจสอบ'],['จำนวนและรายละเอียด',servicePrintDetail(payload.detail)],['ที่อยู่หน้างาน',payload.address]];
 if(validServiceCoordinates(payload.lat,payload.lng))rows.push(['พิกัดหน้างาน',payload.lat+', '+payload.lng]);
 if(payload.coordinator&&payload.coordinator!=='-')rows.push(['ผู้ประสานงานสำรอง',payload.coordinator]);
 if(payload.preferDate&&payload.preferDate!=='-')rows.push(['วันที่สะดวก',payload.preferDate]);
 if(payload.preferTime&&payload.preferTime!=='-')rows.push(['ช่วงเวลาที่สะดวก',payload.preferTime]);
 const dl=document.createElement('dl');for(const [label,value]of rows){const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;row.append(dt,dd);dl.append(row);}doc.append(dl);
 if(validServiceCoordinates(payload.lat,payload.lng)){const a=document.createElement('a');a.href='https://www.openstreetmap.org/?mlat='+Number(payload.lat)+'&mlon='+Number(payload.lng)+'#map=17/'+Number(payload.lat)+'/'+Number(payload.lng);a.textContent='แผนที่หน้างาน: '+a.href;doc.append(a);}
 if(typeof RequestPhotos!=='undefined')RequestPhotos.previews(doc,true);
 const footer=document.createElement('footer');footer.textContent='เก็บหมายเลขอ้างอิงนี้สำหรับสอบถามทีมงานผ่าน LINE หรือโทร · เอกสารนี้เป็นสรุปคำขอ ยังไม่ใช่การยืนยันราคาและนัดหมาย';doc.append(footer);document.body.classList.add('service-request-print-ready');
}
let servicePrintOriginalTitle='';
document.getElementById('printSentRequest').addEventListener('click',()=>{
 if(document.getElementById('successMsg').hidden||!document.getElementById('requestPrintDocument').children.length)return;
 if(window.ServiceRequestPDF&&window.matchMedia('(max-width:760px)').matches){ServiceRequestPDF.save();return;}
 servicePrintOriginalTitle=document.title;document.title='คำขอแจ้งบริการ '+document.getElementById('sentReference').value;window.print();
});
window.addEventListener('afterprint',()=>{if(servicePrintOriginalTitle){document.title=servicePrintOriginalTitle;servicePrintOriginalTitle='';}});
serviceForm.addEventListener('reset',()=>{document.body.classList.remove('service-request-print-ready');document.getElementById('requestPrintDocument').replaceChildren();if(servicePrintOriginalTitle){document.title=servicePrintOriginalTitle;servicePrintOriginalTitle='';}});

function fitSentRequestDetails(){const panel=document.getElementById('sentFollowup');if(!panel.open||document.getElementById('successMsg').hidden)return;const field=document.getElementById('sentRequestDetails');field.style.height='auto';field.style.height=field.scrollHeight+'px';}
document.getElementById('sentFollowup').addEventListener('toggle',()=>requestAnimationFrame(fitSentRequestDetails));
window.addEventListener('resize',()=>requestAnimationFrame(fitSentRequestDetails));

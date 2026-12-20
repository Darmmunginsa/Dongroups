(async function(){
 'use strict';
 const status=document.getElementById('downloadStatus'),actions=document.getElementById('downloadActions'),help=document.getElementById('downloadHelp');
 const token=new URLSearchParams(location.hash.slice(1)).get('token');
 if(!/^[a-f0-9]{64}$/i.test(token||'')){status.textContent='ลิงก์เอกสารไม่ครบ กรุณาใช้ลิงก์จากปุ่ม PDF ในหน้าสรุปคำขอ';return;}
 if(/Line\/|LIFF|; wv\)/i.test(navigator.userAgent)){
  status.textContent='กรุณาเปิดใน Chrome หรือ Safari เพื่อดาวน์โหลดไฟล์ PDF';
  const link=document.createElement('a'),target=new URL(location.href);target.searchParams.set('openExternalBrowser','1');link.href=target.href;link.rel='noreferrer';link.className='action';link.textContent='เปิดใน Chrome / Safari';actions.append(link);
  help.textContent='หากยังอยู่ใน LINE ให้แตะเมนู ⋮ หรือ … แล้วเลือกเปิดด้วยเบราว์เซอร์อื่น ข้อมูลและรูปอยู่ในลิงก์เดิม ไม่ต้องกรอกใหม่';return;
 }
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
 try{
  const endpoint=new URL(window.SERVICE_CONFIG.endpoint);endpoint.searchParams.set('action','serviceRequestPDFGet');endpoint.searchParams.set('token',token);
  const response=await fetch(endpoint.href,{method:'GET',mode:'cors',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});if(!response.ok)throw Error('เชื่อมต่อไม่สำเร็จ');
  const result=await response.json();if(result.ok!==true)throw Error('ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว');
  if(typeof result.pdf!=='string'||result.pdf.length>4000000||!/^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(result.pdf)||!/^DN-\d{8}-[A-F0-9]{12}$/.test(result.reference))throw Error('ข้อมูลเอกสารไม่ครบ');
  const blob=new Blob([Uint8Array.from(atob(result.pdf),c=>c.charCodeAt(0))],{type:'application/pdf'}),name='Service-request-'+result.reference+'.pdf',url=URL.createObjectURL(blob);
  status.textContent='PDF พร้อมแล้ว · '+result.reference;
  const download=document.createElement('a');download.href=url;download.download=name;download.className='action';download.textContent='ดาวน์โหลด PDF';actions.append(download);
  const open=document.createElement('a');open.href=url;open.target='_blank';open.rel='noopener';open.className='action secondary';open.textContent='เปิดดู PDF';actions.append(open);
  const file=typeof File==='function'?new File([blob],name,{type:'application/pdf'}):null;
  if(file&&navigator.canShare?.({files:[file]})&&navigator.share){const share=document.createElement('button');share.type='button';share.className='action secondary';share.textContent='แชร์ไฟล์ PDF';share.onclick=async()=>{try{await navigator.share({files:[file],title:'สรุปคำขอแจ้งบริการ'});}catch(error){if(error.name!=='AbortError')help.textContent='แชร์ไฟล์ไม่ได้ กรุณาดาวน์โหลด PDF แล้วแนบผ่าน LINE';}};actions.append(share);}
  help.textContent='เอกสารฉบับเดิมพร้อมรูปแนบครบ สามารถดาวน์โหลดแล้วแนบส่งใน LINE ได้';
 }catch(error){status.textContent='เปิดเอกสารไม่ได้ · '+(error.name==='AbortError'?'เชื่อมต่อนานเกินไป กรุณาลองใหม่':error.message);help.textContent='กลับไปที่หน้าสรุปเดิมแล้วกดปุ่ม PDF เพื่อสร้างลิงก์ใหม่ โดยไม่ต้องส่งคำขอซ้ำ';}
 finally{clearTimeout(timer);}
})();

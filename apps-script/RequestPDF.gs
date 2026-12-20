/** Temporary PDF handoff. Files stay private; only a 24-hour bearer link can retrieve a PDF. */
function servicePdfFolder_(){
  var props=PropertiesService.getScriptProperties(),id=props.getProperty('SERVICE_REQUEST_PDF_FOLDER_ID');
  if(id)return DriveApp.getFolderById(id);
  var folder=DriveApp.createFolder('Dongroups Temporary Request PDFs');
  props.setProperty('SERVICE_REQUEST_PDF_FOLDER_ID',folder.getId());return folder;
}
function servicePdfHash_(value){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value).map(function(b){return ('0'+(b&255).toString(16)).slice(-2);}).join('');}
function routeServiceRequestPDF(input){
  var lock=LockService.getScriptLock();
  try{
    if(!/^DN-\d{8}-[A-F0-9]{12}$/.test(input.reference||''))throw Error('Invalid reference');
    if(typeof input.pdf!=='string'||input.pdf.length>4000000||!/^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(input.pdf))throw Error('Invalid PDF');
    var bytes=Utilities.base64Decode(input.pdf),text=Utilities.newBlob(bytes).getDataAsString('ISO-8859-1');
    if(bytes.length>3000000||text.indexOf('%PDF-1.4\n')!==0||!/%%EOF\s*$/.test(text)||/\/(JavaScript|JS|OpenAction|AA|Launch|EmbeddedFile|RichMedia|AcroForm)\b/.test(text))throw Error('Invalid PDF');
    lock.waitLock(25000);
    var token=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,''),expires=Date.now()+86400000;
    var file=servicePdfFolder_().createFile(Utilities.newBlob(bytes,'application/pdf',servicePdfHash_(token)+'.pdf'));
    file.setDescription(JSON.stringify({reference:input.reference,expires:expires}));
    return servicePhotoReply_({ok:true,reference:input.reference,token:token,expires:expires});
  }catch(error){return servicePhotoReply_({ok:false,error:'ยังเตรียมลิงก์ PDF ไม่สำเร็จ กรุณาลองใหม่'});}
  finally{try{lock.releaseLock();}catch(ignore){}}
}
function routeServiceRequestPDFGet(e){
  try{
    var token=e&&e.parameter&&e.parameter.token;
    if(!/^[a-f0-9]{64}$/i.test(token||''))throw Error('Invalid link');
    var props=PropertiesService.getScriptProperties(),id=props.getProperty('SERVICE_REQUEST_PDF_FOLDER_ID');
    if(!id)throw Error('Not found');
    var files=DriveApp.getFolderById(id).getFilesByName(servicePdfHash_(token)+'.pdf');
    if(!files.hasNext())throw Error('Not found');
    var file=files.next(),meta=JSON.parse(file.getDescription()||'{}');
    if(!meta.expires||meta.expires<=Date.now())throw Error('Expired');
    return servicePhotoReply_({ok:true,reference:meta.reference,expires:meta.expires,pdf:Utilities.base64Encode(file.getBlob().getBytes())});
  }catch(error){return servicePhotoReply_({ok:false,error:'ลิงก์ PDF ไม่ถูกต้องหรือหมดอายุแล้ว กรุณากลับไปสร้างลิงก์ใหม่จากหน้าสรุปเดิม'});}
}
/** Daily maintenance removes expired temporary PDFs to recoverable Drive trash. */
function cleanupServiceRequestPDFs(){
  var id=PropertiesService.getScriptProperties().getProperty('SERVICE_REQUEST_PDF_FOLDER_ID');if(!id)return 0;
  var files=DriveApp.getFolderById(id).getFiles(),removed=0;
  while(files.hasNext()){
    var file=files.next(),meta;try{meta=JSON.parse(file.getDescription()||'{}');}catch(ignore){continue;}
    if(meta.expires&&meta.expires<=Date.now()){file.setTrashed(true);removed++;}
  }
  return removed;
}
function setupServiceRequestPDFs(){servicePdfFolder_();console.log('Temporary PDF storage ready; set a daily trigger for cleanupServiceRequestPDFs');}

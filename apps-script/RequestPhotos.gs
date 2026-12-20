/** Photo storage add-on. Add routing to the existing doPost; preserve form and warranty handlers. */
function routeServiceRequestPhotos(e) {
  var raw=e&&e.postData&&e.postData.contents;
  if(!raw)return null;
  if(raw.length>4300000)return servicePhotoReply_({ok:false,error:'รูปมีขนาดรวมใหญ่เกินไป'});
  var input;try{input=JSON.parse(raw);}catch(ignore){return null;}
  if(input.action==='serviceRequestPDF')return routeServiceRequestPDF(input);
  if(input.action!=='serviceRequestPhotos')return null;
  var lock=LockService.getScriptLock();
  try{
    lock.waitLock(25000);
    var result=saveServiceRequestPhotos_(input);
    return servicePhotoReply_({ok:true,reference:input.reference,photos:result});
  }catch(error){return servicePhotoReply_({ok:false,error:'ยังบันทึกรูปไม่ครบ กรุณาลองอีกครั้ง'});}
  finally{try{lock.releaseLock();}catch(ignore){}}
}
function servicePhotoReply_(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);}
function validateServiceRequestPhotos_(input){
  if(!/^DN-\d{8}-[A-F0-9]{12}$/.test(input.reference||''))throw Error('Invalid reference');
  if(!Array.isArray(input.photos)||input.photos.length<1||input.photos.length>4)throw Error('Invalid count');
  var count={model:0,symptom:0},seen={};
  return input.photos.map(function(photo){
    if(!photo||!Object.prototype.hasOwnProperty.call(count,photo.group)||++count[photo.group]>2)throw Error('Invalid photo group');
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(photo.id||'')||seen[photo.id])throw Error('Invalid photo ID');seen[photo.id]=true;
    if(typeof photo.dataUrl!=='string'||photo.dataUrl.length>1000030||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo.dataUrl))throw Error('Invalid image data');
    var bytes=Utilities.base64Decode(photo.dataUrl.split(',')[1]);
    if(bytes.length<6||bytes.length>750000||(bytes[0]&255)!==255||(bytes[1]&255)!==216||(bytes[2]&255)!==255||(bytes[bytes.length-2]&255)!==255||(bytes[bytes.length-1]&255)!==217)throw Error('Invalid JPEG');
    return {id:photo.id,group:photo.group,bytes:bytes,digest:Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(function(v){return ('0'+(v&255).toString(16)).slice(-2);}).join('')};
  });
}
function servicePhotoFolder_(){
  var props=PropertiesService.getScriptProperties(),id=props.getProperty('SERVICE_REQUEST_PHOTO_FOLDER_ID');
  if(id)return DriveApp.getFolderById(id);
  var folder=DriveApp.createFolder('Dongroups Service Request Photos');
  props.setProperty('SERVICE_REQUEST_PHOTO_FOLDER_ID',folder.getId());return folder;
}
function saveServiceRequestPhotos_(input){
  var photos=validateServiceRequestPhotos_(input),root=servicePhotoFolder_(),folders=root.getFoldersByName(input.reference),folder=folders.hasNext()?folders.next():root.createFolder(input.reference),result=[];
  // Deterministic names and content checks make a retry safe after a partial upload.
  var stored=[],iterator=folder.getFiles();while(iterator.hasNext()){var storedFile=iterator.next();if(/^(model|symptom)-/.test(storedFile.getName()))stored.push(storedFile.getName());}
  for(var i=0;i<photos.length;i++){
    var photo=photos[i],name=photo.group+'-'+photo.id+'.jpg',existing=folder.getFilesByName(name),file;
    if(existing.hasNext()){
      file=existing.next();var saved=JSON.parse(file.getDescription()||'{}');
      if(saved.digest!==photo.digest)throw Error('Photo ID already contains different image');
    }else{
      if(stored.length>=4||stored.filter(function(n){return n.indexOf(photo.group+'-')===0;}).length>=2)throw Error('Reference photo limit exceeded');
      file=folder.createFile(Utilities.newBlob(photo.bytes,'image/jpeg',name));
      file.setDescription(JSON.stringify({reference:input.reference,group:photo.group,id:photo.id,digest:photo.digest}));stored.push(name);
    }
    // Inherit owner/folder permissions. Never enable ANYONE_WITH_LINK sharing here.
    result.push({id:photo.id,group:photo.group,url:'https://drive.google.com/file/d/'+file.getId()+'/view'});
  }
  return result;
}


function setupServiceRequestPhotos(){return servicePhotoFolder_().getId();}

function routeServiceRequestPhotoGet(e){if(e&&e.parameter&&e.parameter.action==='serviceRequestPDFGet')return routeServiceRequestPDFGet(e);if(!e||!e.parameter||e.parameter.action!=='servicePhotoCapabilities')return null;return servicePhotoReply_({ok:true,photoUpload:true,pdfHandoff:true,version:1,maxPerGroup:2,maxBytes:750000});}

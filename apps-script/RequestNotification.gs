/** Build the existing notification with private Drive JPEGs embedded as CID images. Does not send mail. */
function splitServiceNotificationDetail_(value){
  var text=String(value||''),marker='\n\nรูปประกอบคำขอ:\n',at=text.lastIndexOf(marker);
  if(at<0)return {text:text,photos:[]};
  var lines=text.slice(at+marker.length).trim().split('\n'),photos=[];
  if(lines.length>4)return {text:text,photos:[]};
  for(var i=0;i<lines.length;i++){
    var m=lines[i].trim().match(/^(ป้ายรุ่น \/ Serial Number|อาการ \/ หน้าจอแจ้งเตือน): (https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)\/view)$/);
    if(!m)return {text:text,photos:[]};
    photos.push({label:m[1],group:m[1]==='ป้ายรุ่น / Serial Number'?'model':'symptom',url:m[2],id:m[3]});
  }
  return {text:text.slice(0,at),photos:photos};
}
function serviceNotificationEscape_(value){return String(value==null||value===''?'-':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function serviceNotificationImages_(photos,reference){
  var available={};
  if(!photos.length||!/^DN-\d{8}-[A-F0-9]{12}$/.test(reference||''))return available;
  try{
    var rootId=PropertiesService.getScriptProperties().getProperty('SERVICE_REQUEST_PHOTO_FOLDER_ID');if(!rootId)return available;
    var folders=DriveApp.getFolderById(rootId).getFoldersByName(reference);if(!folders.hasNext())return available;
    var files=folders.next().getFiles(),seen={};
    while(files.hasNext()){
      var file=files.next(),id=file.getId(),photo=photos.filter(function(p){return p.id===id;})[0];
      if(!photo||seen[id]||!new RegExp('^'+photo.group+'-[a-f0-9-]{36}\\.jpg$','i').test(file.getName()))continue;
      try{var meta=JSON.parse(file.getDescription()||'{}');if(meta.reference!==reference||meta.group!==photo.group||file.getMimeType()!=='image/jpeg'||file.getSize()>750000)continue;
        available[id]=file.getBlob().setName(photo.group+'-'+(Object.keys(available).length+1)+'.jpg');seen[id]=true;
      }catch(ignore){}
    }
  }catch(ignore){}
  return available;
}
function buildServiceNotification(data){
  var detail=splitServiceNotificationDetail_(data.detail),match=String(data.detail||'').match(/^เลขอ้างอิงคำขอ: (DN-\d{8}-[A-F0-9]{12})\n/),reference=match?match[1]:'',images=serviceNotificationImages_(detail.photos,reference),inline={},escape=serviceNotificationEscape_;
  var rows=[['ชื่อผู้แจ้ง',data.name],['เบอร์โทร',data.phone],['บริการ',data.services],['ยี่ห้อ / รุ่น',[data.brand,data.model].filter(function(v){return v&&v!=='-';}).join(' / ')],['จำนวนและอาการ',detail.text.replace(/^เลขอ้างอิงคำขอ: [^\n]+\n/,'')],['ที่อยู่หน้างาน',data.address],['แผนที่',data.mapLink],['วันที่สะดวก',data.preferDate],['ช่วงเวลา',data.preferTime],['ผู้ประสานงาน',data.coordinator],['เวลาแจ้ง',data.timestamp]];
  var html='<div style="font-family:Tahoma,Arial,sans-serif;color:#17354c;max-width:640px;margin:auto"><div style="background:#173f59;color:white;padding:20px"><strong>D On Net</strong><h2 style="margin:8px 0">แจ้งบริการใหม่</h2>'+(reference?'<p style="margin:0">'+escape(reference)+'</p>':'')+'</div><table role="presentation" style="width:100%;border-collapse:collapse">',body='มีการแจ้งบริการใหม่\n'+(reference?'เลขอ้างอิงคำขอ: '+reference+'\n':'');
  rows.forEach(function(row){html+='<tr><th style="text-align:left;vertical-align:top;width:135px;padding:10px;border-bottom:1px solid #dbe5eb;font-size:14px">'+escape(row[0])+'</th><td style="padding:10px;border-bottom:1px solid #dbe5eb;font-size:14px;word-break:break-word">'+escape(row[1]).replace(/\n/g,'<br>')+'</td></tr>';body+='\n'+row[0]+': '+(row[1]||'-');});html+='</table>';
  detail.photos.forEach(function(photo,i){
    html+='<div style="padding:16px 0"><h3 style="font-size:16px;margin:0 0 10px">'+escape(photo.label)+'</h3>';
    if(images[photo.id]){var cid='requestPhoto'+i;inline[cid]=images[photo.id];html+='<img src="cid:'+cid+'" alt="'+escape(photo.label)+'" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:1px solid #dbe5eb;border-radius:8px">';body+='\n'+photo.label+': รูปแสดงในเนื้อหาอีเมล';}
    else{html+='<p>ยังแสดงรูปนี้ในอีเมลไม่ได้ <a href="'+escape(photo.url)+'">เปิดรูปต้นฉบับ</a></p>';body+='\n'+photo.label+': '+photo.url;}
    html+='</div>';
  });
  html+='<p style="padding:16px;background:#f1f8fc;font-size:14px">กรุณาโทรยืนยันนัดหมายภายใน 24 ชั่วโมง</p></div>';body+='\n\nกรุณาโทรยืนยันนัดหมายภายใน 24 ชั่วโมง';
  var options={htmlBody:html};if(Object.keys(inline).length)options.inlineImages=inline;
  return {subject:('แจ้งบริการใหม่ — '+(data.name||'-')+' ('+(data.phone||'-')+')').replace(/[\r\n]+/g,' '),body:body,options:options};
}

/** Backups of the authoritative Health workbook. No access to food inventory. */
const SC_BACKUP_ENABLED='STOCK42_SANTE_BACKUP_ENABLED';
const SC_BACKUP_FOLDER='STOCK42_SANTE_BACKUP_FOLDER_ID';
const SC_BACKUP_LAST='STOCK42_SANTE_BACKUP_LAST';
const SC_BACKUP_PENDING='STOCK42_SANTE_BACKUP_PENDING';
const SC_BACKUP_ERROR='STOCK42_SANTE_BACKUP_ERROR';
function scBackupStatus_(){
 const p=PropertiesService.getScriptProperties();
 let last=null;try{last=JSON.parse(p.getProperty(SC_BACKUP_LAST)||'null');}catch(e){}
 return {supported:true,enabled:p.getProperty(SC_BACKUP_ENABLED)==='1',pending:p.getProperty(SC_BACKUP_PENDING)==='1',last,error:p.getProperty(SC_BACKUP_ERROR)||'',folderId:p.getProperty(SC_BACKUP_FOLDER)||''};
}
function scBackupPayload_(){
 const ss=SpreadsheetApp.openById(SC_FILE);
 const sheets=ss.getSheets().filter(sh=>sh.getName()!=='Configuration').map(sh=>{
  const range=sh.getDataRange();
  return {name:sh.getName(),values:range.getValues(),formulas:range.getFormulas(),numberFormats:range.getNumberFormats()};
 });
 const snapshot=scRead_();
 const data={format:'stock42-sante-server-backup',schemaVersion:1,service:SC_SERVICE,sourceSpreadsheetId:SC_FILE,createdAt:new Date().toISOString(),snapshot,sheets,excluded:['Configuration (identifiants de connexion)']};
 const raw=JSON.stringify(data),token=scToken_();
 if(!sheets.some(sh=>sh.name===SC_LOTS)||!sheets.some(sh=>sh.name===SC_MOVES))throw Error('Sauvegarde Santé incomplète.');
 if(token&&raw.includes(token))throw Error('Sauvegarde refusée : identifiant de connexion détecté.');
 if(Utilities.newBlob(raw).getBytes().length>8*1024*1024)throw Error('Sauvegarde Santé trop volumineuse.');
 return {data,raw};
}
function scSaveBackup_(reason,requestId){
 const p=PropertiesService.getScriptProperties(),cache=CacheService.getScriptCache();
 const receiptKey=requestId?'sc_backup_'+requestId:'';
 if(receiptKey){const previous=cache.get(receiptKey);if(previous)return JSON.parse(previous);}
 p.setProperty(SC_BACKUP_PENDING,'1');
 try{
  const payload=scBackupPayload_();
  let folderId=p.getProperty(SC_BACKUP_FOLDER);
  if(!folderId){
   const folder=Drive.Files.create({name:'Stock42_Sante_Sauvegardes_Automatiques',mimeType:'application/vnd.google-apps.folder'},null,{fields:'id,name'});
   if(!folder||!folder.id)throw Error('Création du dossier Santé non confirmée.');
   folderId=folder.id;p.setProperty(SC_BACKUP_FOLDER,folderId);
  }
  const name='Stock42Sante_auto_'+Utilities.formatDate(new Date(),'Europe/Paris','yyyyMMdd_HHmmss_SSS')+'.json';
  const file=Drive.Files.create({name,mimeType:'application/json',parents:[folderId]},Utilities.newBlob(payload.raw,'application/json',name),{fields:'id,name,size,parents'});
  if(!file||!file.id)throw Error('Création du fichier Santé non confirmée.');
  const last={at:payload.data.createdAt,fileId:file.id,name:file.name,lotCount:payload.data.snapshot.lots.length,productCount:payload.data.snapshot.products.length,sheetCount:payload.data.sheets.length,reason:reason};
  p.setProperty(SC_BACKUP_LAST,JSON.stringify(last));p.deleteProperty(SC_BACKUP_PENDING);p.deleteProperty(SC_BACKUP_ERROR);
  const result={ok:true,service:SC_SERVICE,backupSaved:true,backup:scBackupStatus_()};
  if(receiptKey)cache.put(receiptKey,JSON.stringify(result),3600);
  return result;
 }catch(e){
  // Do not expose raw provider exceptions or workbook contents through diagnostics.
  p.setProperty(SC_BACKUP_ERROR,'Sauvegarde Drive Santé non confirmée. Vérifier les autorisations Google et le dossier de sauvegarde.');
  return {ok:false,service:SC_SERVICE,error:'Sauvegarde Drive Santé non confirmée. Vérifier les autorisations Google et le dossier de sauvegarde.',backup:scBackupStatus_()};
 }
}
function scSnapshotWithBackup_(data){
 if(scBackupStatus_().enabled&&scBackupStatus_().pending)scSaveBackup_('reprise', '');
 return {...(data&&data.allocationModel===3?scRead_():scLegacyRead_()),backup:scBackupStatus_()};
}
function scMutationWithBackup_(action,data,id){
 const result=scMutate_(action,data,id);
 if(result.ok===true&&scBackupStatus_().enabled&&(!result.duplicate||scBackupStatus_().pending))scSaveBackup_('modification',id);
 // A failed backup never makes a committed stock operation look rejected.
 return {...result,backup:scBackupStatus_()};
}
function scBackupAction_(action,id){
 if(action==='backupStatus')return {ok:true,service:SC_SERVICE,backup:scBackupStatus_()};
 if(action==='backupNow')return scSaveBackup_('manuelle',id);
 throw Error('Action sauvegarde inconnue.');
}
function activerSauvegardeSante(){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const result=scSaveBackup_('activation','');
  if(!result.ok)throw Error(result.error);
  PropertiesService.getScriptProperties().setProperty(SC_BACKUP_ENABLED,'1');
  console.log(JSON.stringify({ok:true,service:SC_SERVICE,backup:scBackupStatus_()}));
 }finally{lock.releaseLock();}
}

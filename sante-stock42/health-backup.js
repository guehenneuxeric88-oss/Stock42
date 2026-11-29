// Health backups use the existing authenticated Health connection on every device.
(function(){
 let status=null,busy=false;
 const mode=$('healthDriveMode'),last=$('healthDriveLast'),detail=$('healthDriveStatus'),button=$('healthDriveNow');
 // The copied food-backup transport must never be used for Health data.
 scheduleCloudBackup=function(){};
 function render(message){
  mode.textContent=!status?'À vérifier':status.enabled?(status.pending?'Activée — copie en attente':'Activée'):'À activer sur le serveur';
  last.textContent=status?.last?.at?new Date(status.last.at).toLocaleString('fr-FR'):'Jamais';
  const folder=$('healthDriveFolder');
  folder.hidden=!status?.folderId;
  if(status?.folderId)folder.href='https://drive.google.com/drive/folders/'+encodeURIComponent(status.folderId);
  detail.textContent=message||status?.error||(status?.last?'Copie confirmée : '+status.last.lotCount+' lots, '+status.last.productCount+' produits, '+status.last.sheetCount+' onglets.':'Synchronisez pour vérifier la protection Santé.');
  button.disabled=busy||!status?.supported||!healthServerReady||guestModeEnabled()||!navigator.onLine;
 }
 function update(value){if(value&&value.supported===true){status=value;render();}}
 const read=santeReadRequest;
 santeReadRequest=async function(...args){const result=await read(...args);update(result.backup);return result;};
 const payload=backupPayload;
 backupPayload=function(){return {...payload(),containers:get('stock42SanteCloneContainers',[]),serverNextLot:localStorage.getItem('stock42SanteCloneServerNextLot')||''};};
 const sync=syncLotsFromSheet;
 syncLotsFromSheet=async function(){const ok=await sync();if(ok)createAutomaticBackup('Synchronisation Santé');render();return ok;};
 $('syncLotsBtn').onclick=()=>syncLotsFromSheet();
 $('saveSync').onclick=async()=>{
  localStorage.setItem(LS.syncUrl,$('syncUrl').value.trim());localStorage.setItem(LS.syncKey,$('syncKey').value.trim());
  $('syncMsg').textContent='Connexion enregistrée sur cet appareil.';createAutomaticBackup('Configuration');await syncLotsFromSheet();
 };
 button.onclick=async()=>{
  if(busy||guestModeEnabled()||!healthServerReady||!navigator.onLine)return;
  busy=true;render('Création et vérification de la copie sur Google Drive…');
  try{
   const result=await santeReadRequest('backupNow');update(result.backup);
   if(result.backupSaved!==true||!result.backup?.last?.fileId)throw Error('Le serveur ne confirme pas la création de la copie.');
   render('Sauvegarde Santé confirmée sur Google Drive.');
  }catch(e){render('Sauvegarde non confirmée : '+String(e.message||e));}
  finally{busy=false;button.disabled=!status?.supported||!healthServerReady||guestModeEnabled()||!navigator.onLine;}
 };
 const controls=applySanteReadOnlyControls;
 applySanteReadOnlyControls=function(){controls();render();};
 window.addEventListener('online',()=>render());window.addEventListener('offline',()=>render());
 render();
})();

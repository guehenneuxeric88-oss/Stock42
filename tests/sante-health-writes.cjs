const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(__dirname+'/../apps-script/Stock42SanteClone.gs','utf8');
const token='test-only-key-'.padEnd(64,'x'),cache=new Map(),tables={},opened=[];let writes=0,locked=false,ackLoss=false;
const starts={'Réception & lots':5,Mouvements:5,'Référentiel produits':2,'Commandes Stock42':2};
const ss={getSheetByName(name){tables[name]||=[];return {getLastRow(){return (starts[name]||2)-1+tables[name].length},getMaxRows(){return 500},insertRowsAfter(){},getRange(r,c,n,w){return {getDisplayValue(){return r==='B2'?token:r==='B3'?'1pac-pS7IW66NgaewGJpGz--1CypMeE2pS1C23qtSMhs':'';},getDisplayValues(){return tables[name].slice(r-starts[name],r-starts[name]+n).map(row=>Array.from({length:w},(_,i)=>String(name==='Commandes Stock42'&&c-1+i===1&&String(row[1]).startsWith('=')?((tables['Réception & lots']||[]).some(r=>r[9]===row[0])?'Reçue':'Commandée'):row[c-1+i]??'').replace(/^'/,'')));},setNumberFormat(pattern){assert.equal(pattern,"0");},setValues(rows){assert.equal(locked,true);writes++;for(let i=0;i<rows.length;i++)tables[name][r-starts[name]+i]=rows[i];}};}};}};
const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},SpreadsheetApp:{openById(id){opened.push(id);return ss;},flush(){if(ackLoss){ackLoss=false;throw Error('Simulated acknowledgement loss');}}},Utilities:{formatDate(){return '2026-11-15';},newBlob(value){const b=Buffer.from(value);return {getBytes:()=>b,getDataAsString:()=>b.toString('utf8')};},base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:s=>Buffer.from(s,'base64')},LockService:{getScriptLock(){return {waitLock(){assert.equal(locked,false);locked=true;},releaseLock(){locked=false;}};}},CacheService:{getScriptCache(){return {get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v)};}},ContentService:{MimeType:{JSON:'json',JAVASCRIPT:'js'},createTextOutput(s){return {text:s,setMimeType(){return this;}};}},console,Date,Set,JSON});
vm.runInContext(code+'\n'+fs.readFileSync(__dirname+'/../apps-script/Stock42SanteBackup.gs','utf8'),ctx);const run=s=>vm.runInContext(s,ctx);let seq=0;
function post(action,data={},id=(++seq).toString(16).padStart(32,'0'),key=token){run('doPost('+JSON.stringify({postData:{contents:JSON.stringify({action,data,requestId:id,token:key})}})+')');return JSON.parse(cache.get('sc_receipt_'+id));}
const snap=()=>post('snapshot');
assert.equal(JSON.parse(run('doGet({parameter:{}})').text).version,2);
assert.equal(post('snapshot',{},undefined,'wrong').error,'unauthorized');assert.equal(writes,0);assert.equal(snap().lots.length,0);
const gloves={produit:'Gants nitrile',categorie:'Protection / EPI',quantite:5,unite:'boîte',ddm:'03/2031',typeDate:'Péremption',location:'42-R3-N2-A',health:{name:'Gants nitrile',kind:'gloves',material:'Nitrile',size:'L',perBox:100,contentUnit:'gants'}};
const id='a'.repeat(32);assert.equal(post('quickEntry',gloves,id).lot,'L0001');assert.equal(snap().lots[0].quantite,5);assert.equal(snap().lots[0].health.perBox,100);assert.equal(snap().lots[0].ddm,'2031-03-31');
// Regression: future rows use French separators, accept Sheets numeric dates and
// ISO strings, and format the delay as a day count rather than a calendar date.
const generated=tables['Réception & lots'][0];
assert.match(generated[18], /ISNUMBER\(G5\)/);
assert.match(generated[18], /INT\(G5\)/);
assert.match(generated[18], /LEFT\(G5;4\)/);
assert.ok(!generated[18].includes(','));
assert.ok(!generated[19].includes(','));
assert.match(generated[19], /S5="";""/);
assert.ok(code.trimEnd().endsWith(fs.readFileSync(__dirname+'/../apps-script/health-writes.gs','utf8').trimEnd()));
const before=writes;assert.equal(post('quickEntry',gloves,id).duplicate,true);assert.equal(writes,before);assert.equal(snap().lots.length,1);
assert.match(post('quickEntry',{...gloves,quantite:6},id).error,/autre opération/);
assert.match(post('quickEntry',{...gloves,quantite:0}).error,/positif/);
assert.match(post('quickEntry',{...gloves,quantite:1.5}).error,/entier/);
assert.match(post('quickEntry',{...gloves,ddm:'31\/02\/2031'}).error,/Péremption invalide/);
const med={...gloves,produit:'Paracétamol',categorie:'Médicaments',health:{name:'Paracétamol',dosage:'500 mg',form:'Comprimé',perBox:16,contentUnit:'comprimés'}};
assert.equal(post('quickEntry',med).ok,true);assert.match(snap().lots[1].produit,/500 mg.*Comprimé/);
assert.match(post('quickEntry',{...med,health:{...med.health,dosage:''}}).error,/dosage/);
assert.match(post('quickEntry',{...med,typeDate:'Sans date',ddm:''}).error,/obligatoire/);
assert.equal(post('movement',{lot:'L0001',quantite:1,unite:'boîte',commentaire:'Utilisation'}).remaining,4);
assert.match(post('movement',{lot:'L0001',quantite:5,unite:'boîte'}).error,/stock insuffisant/);assert.equal(snap().lots[0].quantite,4);
assert.match(post('movement',{lot:'L0001',quantite:0.5,unite:'boîte'}).error,/Quantité/);
assert.equal(post('quickEntry',{...gloves,ddm:'01/2030'}).ok,true);
assert.match(post('movement',{lot:'L0001',quantite:1,unite:'boîte'}).error,/priorité L0003/);
assert.equal(post('movement',{lot:'L0001',quantite:1,unite:'boîte',fefoOverride:true}).remaining,3);
assert.equal(post('quickEntry',{...gloves,ddm:'01/2020'}).ok,true);
assert.match(post('movement',{lot:'L0004',quantite:1,unite:'boîte'}).error,/périmé/);
assert.equal(post('assign',{lot:'L0001',location:'38-ETAGE-01'}).ok,true);assert.equal(snap().lots[0].emplacement,'38-ETAGE-01');
const retry='b'.repeat(32);ackLoss=true;assert.match(post('quickEntry',{...gloves,health:{...gloves.health,size:'M'}},retry).error,/acknowledgement/);const count=snap().lots.length;
assert.equal(post('quickEntry',{...gloves,health:{...gloves.health,size:'M'}},retry).duplicate,true);assert.equal(snap().lots.length,count);
const order=post('order',{product:'Gants nitrile',category:'Protection / EPI',qty:5,unit:'boîte'});assert.equal(order.orderId,'C0001');
assert.equal(post('receive',{...gloves,orderId:order.orderId}).ok,true);assert.equal(snap().orders[0].status,'Reçue');
assert.match(post('receive',{...gloves,orderId:order.orderId}).error,/déjà réceptionnée/);
assert.ok(opened.every(id=>id==='1pac-pS7IW66NgaewGJpGz--1CypMeE2pS1C23qtSMhs'));assert.equal(locked,false);
assert.equal(JSON.parse(run("doGet({parameter:{action:'receipt',requestId:'bad',callback:'alert'}})").text).error,'invalid_request');
console.log('PASS: boîtes entières, FEFO, péremptions, variantes, verrou, anti-doublon après réponse perdue, commandes/réceptions et fichier Santé exclusivement.');


// Optional physical containers remain separate from stock and commercial packaging.
starts['Contenants Santé']=2;
tables['Contenants Santé']=[['SANTE-01','Boîte 1 — Antidouleurs','','','',''],['SANTE-02','Boîte 2 — Respiratoires','','','',''],[],['Champ prévu','Contenant de rangement']];
assert.equal(snap().containers.length,2);
assert.equal(snap().capabilities.containers,true);
const oldLots=snap().lots;assert.ok(oldLots.every(x=>x.containerId===''));
const withBox={...gloves,containerId:'SANTE-01'};
const boxed=post('quickEntry',withBox);assert.equal(boxed.ok,true);
let lot=snap().lots.find(x=>x.lot===boxed.lot);assert.equal(lot.containerId,'SANTE-01');assert.equal(lot.conditionnement,'100 gants par boîte');
const qty=lot.quantite,location=lot.emplacement,expiry=lot.ddm;
const retries='c'.repeat(32),moveBox={lot:lot.lot,containerId:'SANTE-02',expectedContainerId:'SANTE-01'};
assert.equal(post('container',moveBox,retries).ok,true);
const journalSize=snap().movements.length;
assert.equal(post('container',moveBox,retries).duplicate,true);assert.equal(snap().movements.length,journalSize);
lot=snap().lots.find(x=>x.lot===boxed.lot);assert.equal(lot.containerId,'SANTE-02');assert.equal(lot.quantite,qty);assert.equal(lot.emplacement,location);assert.equal(lot.ddm,expiry);
assert.equal(snap().movements.at(-1).impact,0);
assert.match(post('container',{lot:lot.lot,containerId:'SANTE-01',expectedContainerId:'SANTE-01'}).error,/rangement a changé/);
assert.match(post('container',{lot:lot.lot,containerId:'SANTE-99',expectedContainerId:'SANTE-02'}).error,/inconnu/);
assert.match(post('quickEntry',{...gloves,containerId:'SANTE-99'}).error,/inconnu/);
assert.equal(post('container',{lot:lot.lot,containerId:'',expectedContainerId:'SANTE-02'}).ok,true);
assert.equal(snap().lots.find(x=>x.lot===lot.lot).containerId,'');
assert.equal(post('quickEntry',{...gloves,containerId:''}).ok,true);
assert.equal(post('quickEntry',{...gloves,containerId:null}).ok,true);
assert.equal(post('quickEntry',gloves).ok,true);
assert.match(post('container',{lot:'L9999',containerId:'',expectedContainerId:''}).error,/introuvable/);
assert.ok(oldLots.every(before=>{const after=snap().lots.find(x=>x.lot===before.lot);return before.quantite===after.quantite&&before.emplacement===after.emplacement&&before.ddm===after.ddm}));
console.log('PASS: contenants facultatifs, registre, lots historiques, changement/retrait sans impact stock, anti-doublon et concurrence.');

// Two physical sets of boxes; a single receipt-row write records each split.
tables['Contenants Santé']=['42','38'].flatMap(site=>Array.from({length:8},(_,i)=>[site+'-SANTE-'+String(i+1).padStart(2,'0'),site+' — Boîte '+(i+1),site,'','','']));
assert.equal(snap().containers.length,16);assert.equal(snap().capabilities.split,true);
const source=post('quickEntry',{...gloves,quantite:3,containerId:'42-SANTE-05',lotFabricant:'FAB-COMMUN'}).lot;
assert.ok(source);
assert.match(post('quickEntry',{...gloves,containerId:'38-SANTE-05'}).error,/site/);
assert.match(post('assign',{lot:source,location:'38-ETAGE-01'}).error,/site/);
const sourceBefore=snap().lots.find(x=>x.lot===source),totalBefore=snap().lots.reduce((n,x)=>n+x.quantite,0);
const splitData={lot:source,quantite:1,site:'38',location:'38-ETAGE-01',containerId:'38-SANTE-05',expectedQuantity:3,expectedLocation:sourceBefore.emplacement,expectedContainerId:'42-SANTE-05'};
const splitId='d'.repeat(32),writeBefore=writes;
ackLoss=true;assert.match(post('split',splitData,splitId).error,/acknowledgement/);
assert.equal(writes,writeBefore+1);assert.equal(post('split',splitData,splitId).duplicate,true);
let allocated=snap(),child=allocated.lots.find(x=>x.splitFrom===source),parent=allocated.lots.find(x=>x.lot===source);
assert.equal(parent.quantite,2);assert.equal(child.quantite,1);assert.equal(child.containerId,'38-SANTE-05');assert.equal(child.emplacement,'38-ETAGE-01');
assert.equal(child.lotFabricant,'FAB-COMMUN');assert.equal(child.ddm,parent.ddm);assert.equal(child.rootLot,source);assert.equal(child.health.perBox,100);
assert.equal(allocated.lots.reduce((n,x)=>n+x.quantite,0),totalBefore);
assert.equal(allocated.products.filter(x=>x.name===child.produit).length,1);
assert.match(post('split',splitData).error,/changé|rangements/);
assert.match(post('split',{...splitData,expectedQuantity:2,quantite:3}).error,/insuffisant|rangements/);
assert.match(post('split',{...splitData,expectedQuantity:2,containerId:'42-SANTE-05'}).error,/site|rangements/);
assert.match(post('split',{...splitData,expectedQuantity:2,quantite:0.5}).error,/invalide|rangements/);
assert.ok(!tables['Réception & lots'].at(-1)[19].includes('REPARTITION:'));
// Moving the entire child again conserves its root and cannot duplicate a retry.
const grand=post('split',{lot:child.lot,quantite:1,site:'42',location:'42-R3-N2-C',containerId:'',expectedQuantity:1,expectedLocation:child.emplacement,expectedContainerId:child.containerId});
assert.equal(grand.ok,true);allocated=snap();assert.equal(allocated.lots.find(x=>x.lot===child.lot).quantite,0);
assert.equal(allocated.lots.find(x=>x.lot===grand.lot).rootLot,source);assert.equal(allocated.lots.reduce((n,x)=>n+x.quantite,0),totalBefore);
// FEFO is enforced inside each site's available stock, not across buildings.
post('quickEntry',{...gloves,produit:'Gants multisite',health:{...gloves.health,name:'Gants multisite'},ddm:'01/2030',containerId:'42-SANTE-01'});
const site38=post('quickEntry',{...gloves,produit:'Gants multisite',health:{...gloves.health,name:'Gants multisite'},ddm:'03/2031',location:'38-ETAGE-02',containerId:'38-SANTE-01'}).lot;
assert.equal(post('movement',{lot:site38,quantite:1,unite:'boîte'}).ok,true);
assert.equal(post('movement',{lot:source,allocationId:source,expectedQuantity:2,expectedLocation:sourceBefore.emplacement,expectedContainerId:'42-SANTE-05',quantite:1,unite:'boîte',fefoOverride:true}).ok,true);
assert.equal(snap().lots.reduce((n,x)=>n+x.quantite,0),totalBefore+8);
console.log('PASS: 16 site-specific boxes, site guards, split conservation, lineage, partial/full/nested split, stale stock, retries after lost acknowledgement, FEFO per site.');

// Canonical lots: positions are storage records, never additional lot numbers.
const unique=()=>post('snapshot',{allocationModel:3});
let canonical=unique();assert.equal(canonical.version,3);assert.equal(canonical.capabilities.allocations,true);
assert.equal(canonical.lots.filter(x=>x.lot===source).length,1);assert.ok(!canonical.lots.some(x=>x.lot===child.lot));
const fresh=post('quickEntry',{...gloves,produit:'Essai lot unique',health:{...gloves.health,name:'Essai lot unique'},quantite:6,containerId:'42-SANTE-01',lotFabricant:'LOT-COMMUN'}).lot;
let root=unique().lots.find(x=>x.lot===fresh),next=unique().nextLot;
function positionData(p){return {lot:fresh,allocationId:p.id,expectedQuantity:p.quantite,expectedLocation:p.emplacement||'',expectedContainerId:p.containerId||''};}
const request={...positionData(root.allocations[0]),quantite:2,site:'38',location:'38-ETAGE-01',containerId:'38-SANTE-01'},operation='e'.repeat(32),writesBefore=writes;
ackLoss=true;assert.match(post('redistribute',request,operation).error,/acknowledgement/);assert.equal(post('redistribute',request,operation).duplicate,true);assert.equal(writes,writesBefore+1);
root=unique().lots.find(x=>x.lot===fresh);assert.equal(root.quantite,6);assert.equal(root.allocations.length,2);assert.equal(unique().nextLot,next);assert.equal(root.lotFabricant,'LOT-COMMUN');
assert.deepEqual(Array.from(root.allocations,x=>x.quantite),[4,2]);assert.equal(root.quantiteRecue,6);
assert.match(post('redistribute',request).error,/changé/);
assert.match(post('movement',{lot:fresh,quantite:1,unite:'boîte'}).error,/plusieurs rangements/);
let p38=root.allocations.find(p=>p.site==='38');
assert.match(post('movement',{...positionData(p38),quantite:3,unite:'boîte'}).error,/stock insuffisant/);
assert.equal(post('movement',{...positionData(p38),quantite:1,unite:'boîte'}).ok,true);
root=unique().lots.find(x=>x.lot===fresh);p38=root.allocations.find(p=>p.site==='38');assert.equal(p38.quantite,1);assert.equal(root.quantite,5);assert.equal(root.allocations.find(p=>p.site==='42').quantite,4);
assert.equal(post('assign',{...positionData(p38),location:'38-ETAGE-12'}).ok,true);
root=unique().lots.find(x=>x.lot===fresh);p38=root.allocations.find(p=>p.site==='38');assert.equal(p38.emplacement,'38-ETAGE-12');assert.equal(root.allocations.find(p=>p.site==='42').emplacement,gloves.location);
assert.match(post('container',{...positionData(p38),containerId:'42-SANTE-02'}).error,/site/);
assert.equal(post('container',{...positionData(p38),containerId:'38-SANTE-02'}).ok,true);
root=unique().lots.find(x=>x.lot===fresh);p38=root.allocations.find(p=>p.site==='38');
assert.equal(post('inventory',{...positionData(p38),location:'38-ETAGE-12',present:false}).ok,true);assert.equal(unique().lots.find(x=>x.lot===fresh).quantite,5);
const merged=post('redistribute',{...positionData(p38),quantite:1,site:'42',location:gloves.location,containerId:'42-SANTE-01'});assert.equal(merged.ok,true);assert.equal(merged.lot,fresh);
root=unique().lots.find(x=>x.lot===fresh);assert.equal(root.quantite,5);assert.equal(root.allocations.length,2);assert.equal(root.allocations.find(p=>p.site==='38').quantite,0);assert.equal(root.allocations.find(p=>p.site==='42').quantite,5);assert.equal(unique().nextLot,next);
const only=root.allocations.find(p=>p.site==='42');assert.match(post('redistribute',{...positionData(only),quantite:1,site:'42',location:gloves.location,containerId:'42-SANTE-01'}).error,/identiques/);
assert.equal(post('inventory',{location:'38-ETAGE-02',present:true}).ok,true);assert.equal(unique().movements.at(-1).type,'Contrôle inventaire');
assert.equal(unique().lots.filter(l=>l.produit===root.produit).length,1);
assert.equal(locked,false);
console.log('PASS: canonical lot identity, legacy regrouping, per-position exit/assignment/container/inventory, conserved quantity and lot numbering, stale operations, no-op transfers, merged destinations, idempotence after lost acknowledgement.');


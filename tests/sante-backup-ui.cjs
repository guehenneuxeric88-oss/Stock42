const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const html=fs.readFileSync(__dirname+'/../sante-stock42/index.html','utf8');
const dom=new JSDOM(html,{url:'https://stock42.example/sante-stock42/'}),document=dom.window.document;
const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)},events=new Map();
const context=vm.createContext({document,window:{addEventListener(n,f){events.set(n,f)},scrollTo(){}},navigator:{onLine:true},localStorage:storage,sessionStorage:storage,console,Date,Intl,URL,Blob,File,crypto:require('crypto').webcrypto,setTimeout(){return 1},clearTimeout(){},setInterval(){},clearInterval(){},confirm:()=>true,alert:()=>{},fetch(){throw Error('No live network')}});
const run=s=>vm.runInContext(s,context),$=id=>document.getElementById(id),change=id=>$(id).dispatchEvent(new dom.window.Event('change'));
const boxes=['42','38'].flatMap(site=>Array.from({length:8},(_,i)=>({id:site+'-SANTE-'+String(i+1).padStart(2,'0'),name:site+' — Boîte '+(i+1),site})));
const make=(lot,other,name,count)=>({lot,produit:name,categorie:'Médicaments',quantite:4,unite:'boîte',health:{perBox:count,contentUnit:'comprimés'},ddm:'2029-05-01',typeDate:'Péremption',lotFabricant:'FAB1',emplacement:'',containerId:'',legacyAliases:[other],allocations:[{id:lot,quantite:2,site:'42',emplacement:'42-R3-N3-A',containerId:'42-SANTE-01'},{id:other,quantite:2,site:'38',emplacement:'38-ETAGE-12',containerId:'38-SANTE-01'}]});
const snapshot={ok:true,version:3,capabilities:{containers:true,allocations:true},containers:boxes,lots:[make('L0011','L0012','Ibuprofène 400 mg',12),make('L0013','L0014','Doliprane 500 mg',16)],products:[],orders:[],movements:[],nextLot:'L0015',readAt:'2026-11-22'};

let backupCalls=0,failBackup=false;
snapshot.backup={supported:true,enabled:true,pending:false,last:{at:'2026-11-29T16:00:00Z',fileId:'test-file',lotCount:2,productCount:0,sheetCount:4},folderId:'private-test-folder',error:''};
context.request=async(action,input)=>{
 if(action==='snapshot')return JSON.parse(JSON.stringify(snapshot));
 if(action==='backupNow'){backupCalls++;if(failBackup)throw Error('Drive non confirmé');return {ok:true,service:'Stock42SanteClone',backupSaved:true,backup:snapshot.backup};}
 throw Error('Unexpected action '+action);
};
for(const p of ['health-rules.js','health-scan-codes.js'])run(fs.readFileSync(__dirname+'/../sante-stock42/'+p,'utf8'));
run([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'));
run(fs.readFileSync(__dirname+'/../sante-stock42/health-ui.js','utf8'));
run('santeReadRequest=request');
run(fs.readFileSync(__dirname+'/../sante-stock42/health-containers.js','utf8'));
run(fs.readFileSync(__dirname+'/../sante-stock42/health-backup.js','utf8'));
(async()=>{
 assert.equal($('healthDriveNow').disabled,true);
 storage.setItem(run('LS.syncUrl'),'https://health.example/exec');await events.get('DOMContentLoaded')();
 assert.equal($('healthDriveMode').textContent,'Activée');assert.equal($('healthDriveNow').disabled,false);
 assert.match($('healthDriveStatus').textContent,/2 lots/);
 assert.equal($('healthDriveFolder').hidden,false);assert.ok($('healthLegacyCloud').hidden);
 const local=run('readAutoBackups()[0]');assert.equal(local.catalog.length,2);assert.equal(local.containers.length,16);assert.equal(local.catalog[0].allocations.length,2);
 await $('healthDriveNow').onclick();assert.equal(backupCalls,1);assert.match($('healthDriveStatus').textContent,/confirmée sur Google Drive/);
 failBackup=true;await $('healthDriveNow').onclick();assert.match($('healthDriveStatus').textContent,/non confirmée/);
 storage.setItem(run('LS.guestMode'),'1');run('applySanteReadOnlyControls()');assert.equal($('healthDriveNow').disabled,true);
 await $('healthDriveNow').onclick();assert.equal(backupCalls,2);
 assert.equal(storage.getItem(run('LS.cloudKey')),null,'no extra Drive credential');
 console.log('PASS Health backup UI: shared authenticated connection, honest receipt status, manual backup errors, local allocations/containers, guest controls, no extra key.');
})().catch(e=>{console.error(e);process.exitCode=1});

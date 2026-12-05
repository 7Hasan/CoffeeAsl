/** ASL backup service. daily, weekly, manual. Daily: DB daily and full weekly. */
function aslBackupEnsureRoot_(){const p=PropertiesService.getScriptProperties();let id=p.getProperty('ASL_AUTOMATED_BACKUP_FOLDER_ID'),f;try{f=id?DriveApp.getFolderById(id):null}catch(_){f=null}if(!f){f=DriveApp.createFolder('ASL_AUTOMATED_BACKUPS');f.setDescription('Private automated backups for ASL Coffee.');p.setProperty('ASL_AUTOMATED_BACKUP_FOLDER_ID',f.getId())}return f}
function setupAslDailyBackup(){aslBackupEnsureRoot_();return aslAdminBackupConfigure_('daily')}
function aslAdminBackupGetStatus_(){const p=PropertiesService.getScriptProperties(),mode=p.getProperty('ASL_BACKUP_MODE')||'manual',root=aslBackupEnsureRoot_(),it=root.getFolders(),history=[];while(it.hasNext()){const f=it.next();if(f.getName().indexOf('ASL_BACKUP_')!==0)continue;let m={};const fs=f.getFilesByName('backup-manifest.json');if(fs.hasNext()){try{m=JSON.parse(fs.next().getBlob().getDataAsString())}catch(_){}}history.push({id:f.getId(),name:f.getName(),createdAt:m.createdAt||f.getDateCreated().toISOString(),completed:m.completed===true,fullAssetsBackup:m.fullAssetsBackup===true})}history.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));return{ok:true,mode:mode,schedule:mode==='daily'?'قاعدة البيانات يوميًا ونسخة شاملة أسبوعيًا':mode==='weekly'?'نسخة شاملة أسبوعيًا':'يدوي فقط',retentionDays:Number(p.getProperty('ASL_BACKUP_RETENTION_DAYS')||45),history:history.slice(0,20)}}
function aslAdminBackupConfigure_(mode){const m=String(mode||'').toLowerCase();if(['daily','weekly','manual'].indexOf(m)<0)throw new Error('اختر يوميًا أو أسبوعيًا أو يدويًا.');const p=PropertiesService.getScriptProperties();aslBackupEnsureRoot_();p.setProperty('ASL_BACKUP_MODE',m);ScriptApp.getProjectTriggers().forEach(t=>{if(['runAslScheduledBackup','runAslDailyBackup'].indexOf(t.getHandlerFunction())>=0)ScriptApp.deleteTrigger(t)});if(m==='daily')ScriptApp.newTrigger('runAslScheduledBackup').timeBased().everyDays(1).atHour(3).create();if(m==='weekly')ScriptApp.newTrigger('runAslScheduledBackup').timeBased().everyWeeks(1).onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).create();return{ok:true,mode:m}}
function aslAdminBackupRunNow_(){return aslRunBackup_(true,'manual')}
function runAslScheduledBackup(){const m=PropertiesService.getScriptProperties().getProperty('ASL_BACKUP_MODE')||'manual';if(m==='manual')return{ok:true,skipped:true};return aslRunBackup_(m==='weekly'||(m==='daily'&&new Date().getDay()===0),m)}
function aslRunBackup_(full,sourceMode){const lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw new Error('هناك نسخة احتياطية قيد التنفيذ.');let folder=null;try{const p=PropertiesService.getScriptProperties();if(typeof ASL_IMAGE_SPREADSHEET_ID==='undefined'||!ASL_IMAGE_SPREADSHEET_ID)throw new Error('معرّف قاعدة البيانات غير موجود.');const now=new Date(),stamp=Utilities.formatDate(now,Session.getScriptTimeZone(),'yyyyMMdd_HHmmss'),root=aslBackupEnsureRoot_();folder=root.createFolder('ASL_BACKUP_'+stamp);const copy=DriveApp.getFileById(ASL_IMAGE_SPREADSHEET_ID).makeCopy('ASL_DATABASE_'+stamp,folder);const m={createdAt:now.toISOString(),spreadsheetBackupId:copy.getId(),fullAssetsBackup:!!full,sourceMode:sourceMode,completed:false};if(full){const rid=p.getProperty('ASL_PRIVATE_PAYMENT_RECEIPT_FOLDER_ID'),did=p.getProperty('ASL_PRIVATE_IMAGE_FOLDER_ID');if(!rid||!did)throw new Error('إعداد مجلد سندات الدفع أو مسودات الصور غير مكتمل.');m.receiptFiles=aslBackupCopyFolderFiles_(DriveApp.getFolderById(rid),folder.createFolder('Private payment receipts'));m.draftFiles=aslBackupCopyFolderFiles_(DriveApp.getFolderById(did),folder.createFolder('Private image drafts'));m.githubArchive=aslBackupGitHubSource_(p,folder,stamp)}m.completed=true;folder.createFile('backup-manifest.json',JSON.stringify(m,null,2),MimeType.PLAIN_TEXT);aslBackupPruneOld_(root,Number(p.getProperty('ASL_BACKUP_RETENTION_DAYS')||45));return{ok:true,folderId:folder.getId(),manifest:m}}catch(e){if(folder){try{folder.createFile('BACKUP-INCOMPLETE.txt',String(e&&e.stack||e),MimeType.PLAIN_TEXT)}catch(_){}}throw e}finally{lock.releaseLock()}}
function aslBackupCopyFolderFiles_(sourceFolder, targetFolder) {
  const files = sourceFolder.getFiles();
  let count = 0;
  while (files.hasNext()) {
    const source = files.next();
    const copy = source.makeCopy(source.getName(), targetFolder);
    copy.setDescription(source.getDescription() || '');
    count++;
  }
  return count;
}

function aslBackupGitHubSource_(props, backupFolder, stamp) {
  const token = props.getProperty('ASL_GITHUB_TOKEN');
  const owner = props.getProperty('ASL_GITHUB_OWNER');
  const repo = props.getProperty('ASL_GITHUB_REPO');
  const branch = props.getProperty('ASL_GITHUB_BRANCH') || 'feat/store-foundation';
  if (!token || !owner || !repo) throw new Error('GitHub backup settings are missing in Script Properties.');
  const url = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' +
    encodeURIComponent(repo) + '/zipball/' + encodeURIComponent(branch);
  const response = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    muteHttpExceptions: true
  });
  if (response.getResponseCode() !== 200) {
    throw new Error('GitHub source archive failed (' + response.getResponseCode() + ').');
  }
  const blob = Utilities.newBlob(response.getContent(), 'application/zip', 'ASL_GITHUB_SOURCE_' + stamp + '.zip');
  return backupFolder.createFile(blob).getId();
}

function aslBackupPruneOld_(root, retentionDays) {
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const folders = root.getFolders();
  while (folders.hasNext()) {
    const folder = folders.next();
    const match = folder.getName().match(/^ASL_BACKUP_(\d{8})_(\d{6})$/);
    if (!match) continue;
    const y = Number(match[1].slice(0,4)), m = Number(match[1].slice(4,6))-1, d = Number(match[1].slice(6,8));
    const hh = Number(match[2].slice(0,2)), mm = Number(match[2].slice(2,4)), ss = Number(match[2].slice(4,6));
    if (new Date(y,m,d,hh,mm,ss).getTime() < cutoff) folder.setTrashed(true);
  }
}

/**
 * Restores all tabs into the existing live spreadsheet ID.
 * Run manually with the ID of the backup spreadsheet and exact confirmation text.
 * Example: restoreAslDatabaseBackup('BACKUP_SPREADSHEET_ID', 'RESTORE_ASL_DATABASE')
 */
function restoreAslDatabaseBackup(backupSpreadsheetId, confirmation) {
  if (String(confirmation || '') !== 'RESTORE_ASL_DATABASE') {
    throw new Error('Restore blocked. Pass the exact confirmation RESTORE_ASL_DATABASE.');
  }
  const sourceId = String(backupSpreadsheetId || '').trim();
  if (!sourceId || sourceId === ASL_IMAGE_SPREADSHEET_ID) throw new Error('A different backup spreadsheet ID is required.');
  const source = SpreadsheetApp.openById(sourceId);
  const target = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID);
  const temporary = target.insertSheet('_ASL_RESTORE_TEMP_' + Date.now());
  target.getSheets().filter(sheet => sheet.getSheetId() !== temporary.getSheetId()).forEach(sheet => target.deleteSheet(sheet));
  source.getSheets().forEach(sourceSheet => {
    const copied = sourceSheet.copyTo(target);
    copied.setName(sourceSheet.getName());
  });
  target.deleteSheet(temporary);
  SpreadsheetApp.flush();
  return { ok: true, restoredFrom: sourceId, restoredSheets: source.getSheets().length };
}

/**
 * Restores private image drafts from a weekly backup. Drafts remain private in Drive.
 */
function restoreAslPrivateImageDraftsFromBackup(backupFolderId, confirmation) {
  if (String(confirmation || '') !== 'RESTORE_ASL_IMAGE_DRAFTS') {
    throw new Error('Restore blocked. Pass the exact confirmation RESTORE_ASL_IMAGE_DRAFTS.');
  }
  const props = PropertiesService.getScriptProperties();
  const liveId = props.getProperty('ASL_PRIVATE_IMAGE_FOLDER_ID');
  if (!liveId) throw new Error('Live private image-draft folder is not configured.');
  const backupRoot = DriveApp.getFolderById(String(backupFolderId));
  const sourceFolders = backupRoot.getFoldersByName('Private image drafts');
  if (!sourceFolders.hasNext()) throw new Error('This backup does not contain private image drafts.');
  const source = sourceFolders.next();
  const target = DriveApp.getFolderById(liveId);
  const existing = {};
  const currentFiles = target.getFiles();
  while (currentFiles.hasNext()) {
    const file = currentFiles.next();
    existing[file.getName() + '|' + (file.getDescription() || '')] = true;
  }
  const files = source.getFiles();
  let restored = 0;
  while (files.hasNext()) {
    const file = files.next();
    const key = file.getName() + '|' + (file.getDescription() || '');
    if (existing[key]) continue;
    const copy = file.makeCopy(file.getName(), target);
    copy.setDescription(file.getDescription() || 'ASL_IMAGE_DRAFT');
    existing[key] = true;
    restored++;
  }
  return { ok: true, restoredFiles: restored };
}

/**
 * Copies private payment receipts from a weekly backup back into the live
 * receipt folder and reconnects Orders.payment_receipt_file_id by order ID.
 */
function restoreAslPrivateReceiptsFromBackup(backupFolderId, confirmation) {
  if (String(confirmation || '') !== 'RESTORE_ASL_RECEIPTS') {
    throw new Error('Restore blocked. Pass the exact confirmation RESTORE_ASL_RECEIPTS.');
  }
  const props = PropertiesService.getScriptProperties();
  const liveId = props.getProperty('ASL_PRIVATE_PAYMENT_RECEIPT_FOLDER_ID');
  if (!liveId) throw new Error('Live private receipt folder is not configured.');
  const backupRoot = DriveApp.getFolderById(String(backupFolderId));
  const sourceFolders = backupRoot.getFoldersByName('Private payment receipts');
  if (!sourceFolders.hasNext()) throw new Error('This backup does not contain private payment receipts.');
  const source = sourceFolders.next();
  const target = DriveApp.getFolderById(liveId);
  const ss = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID);
  const orders = ss.getSheetByName('Orders');
  if (!orders) throw new Error('Orders sheet not found.');
  const values = orders.getDataRange().getValues();
  const headers = values[0].map(String);
  const orderCol = headers.indexOf('order_id'), fileCol = headers.indexOf('payment_receipt_file_id');
  if (orderCol < 0 || fileCol < 0) throw new Error('Orders receipt columns are missing.');
  const existing = {};
  const currentFiles = target.getFiles();
  while (currentFiles.hasNext()) {
    const file = currentFiles.next();
    const description = file.getDescription() || '';
    if (description.indexOf('ASL_PRIVATE_PAYMENT_RECEIPT:') === 0) existing[description] = file.getId();
  }
  const files = source.getFiles();
  let restored = 0;
  while (files.hasNext()) {
    const file = files.next();
    const description = file.getDescription() || '';
    if (description.indexOf('ASL_PRIVATE_PAYMENT_RECEIPT:') !== 0) continue;
    let newId = existing[description];
    if (!newId) {
      const copy = file.makeCopy(file.getName(), target);
      copy.setDescription(description);
      newId = copy.getId();
      existing[description] = newId;
      restored++;
    }
    const orderId = description.substring('ASL_PRIVATE_PAYMENT_RECEIPT:'.length);
    for (let r = 1; r < values.length; r++) {
      if (String(values[r][orderCol]) === orderId) {
        orders.getRange(r + 1, fileCol + 1).setValue(newId);
        break;
      }
    }
  }
  return { ok: true, restoredFiles: restored };
}

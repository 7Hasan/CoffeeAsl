/**
 * ASL Coffee — scheduled backups and guarded database restore.
 *
 * Add this file to the existing Apps Script project. It relies on the
 * existing ASL_IMAGE_SPREADSHEET_ID and Script Properties used by image/order addons.
 *
 * Run setupAslDailyBackup() once from the Apps Script editor and authorize it.
 * Daily: spreadsheet snapshot. Every Sunday: also archive GitHub source/assets,
 * private payment receipts and private image drafts. Retains 45 days.
 */

function setupAslDailyBackup() {
  const props = PropertiesService.getScriptProperties();
  let rootId = props.getProperty('ASL_AUTOMATED_BACKUP_FOLDER_ID');
  let root;
  try { root = rootId ? DriveApp.getFolderById(rootId) : null; } catch (_) { root = null; }
  if (!root) {
    root = DriveApp.createFolder('ASL_AUTOMATED_BACKUPS');
    root.setDescription('Private automated backups for ASL Coffee. Do not share publicly.');
    props.setProperty('ASL_AUTOMATED_BACKUP_FOLDER_ID', root.getId());
  }
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() === 'runAslDailyBackup') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('runAslDailyBackup').timeBased().everyDays(1).atHour(3).create();
  return { ok: true, folderId: root.getId(), schedule: 'Daily around 03:00 script timezone', retentionDays: 45 };
}

function runAslDailyBackup() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Backup is already running.');
  let backupFolder = null;
  try {
    const props = PropertiesService.getScriptProperties();
    const rootId = props.getProperty('ASL_AUTOMATED_BACKUP_FOLDER_ID');
    if (!rootId) throw new Error('Run setupAslDailyBackup() first.');
    if (typeof ASL_IMAGE_SPREADSHEET_ID === 'undefined' || !ASL_IMAGE_SPREADSHEET_ID) {
      throw new Error('ASL_IMAGE_SPREADSHEET_ID is missing from the existing Apps Script project.');
    }
    const now = new Date();
    const stamp = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss');
    const root = DriveApp.getFolderById(rootId);
    backupFolder = root.createFolder('ASL_BACKUP_' + stamp);
    const sourceSpreadsheet = DriveApp.getFileById(ASL_IMAGE_SPREADSHEET_ID);
    const sheetCopy = sourceSpreadsheet.makeCopy('ASL_DATABASE_' + stamp, backupFolder);
    const manifest = {
      createdAt: now.toISOString(),
      spreadsheetBackupId: sheetCopy.getId(),
      fullAssetsBackup: now.getDay() === 0,
      notes: ['Daily Google Sheets snapshot', 'Weekly private-file and GitHub source archive'],
      completed: false
    };

    if (now.getDay() === 0) {
      const receiptFolderId = props.getProperty('ASL_PRIVATE_PAYMENT_RECEIPT_FOLDER_ID');
      const draftFolderId = props.getProperty('ASL_PRIVATE_IMAGE_FOLDER_ID');
      if (!receiptFolderId || !draftFolderId) {
        throw new Error('Private receipt or image-draft folder ID is missing in Script Properties.');
      }
      const receiptSource = DriveApp.getFolderById(receiptFolderId);
      const draftSource = DriveApp.getFolderById(draftFolderId);
      manifest.receiptFiles = aslBackupCopyFolderFiles_(receiptSource, backupFolder.createFolder('Private payment receipts'));
      manifest.draftFiles = aslBackupCopyFolderFiles_(draftSource, backupFolder.createFolder('Private image drafts'));
      manifest.githubArchive = aslBackupGitHubSource_(props, backupFolder, stamp);
    }

    manifest.completed = true;
    backupFolder.createFile('backup-manifest.json', JSON.stringify(manifest, null, 2), MimeType.PLAIN_TEXT);
    aslBackupPruneOld_(root, 45);
    console.log('ASL backup completed: ' + backupFolder.getName());
    return { ok: true, folderId: backupFolder.getId(), manifest: manifest };
  } catch (error) {
    if (backupFolder) {
      try { backupFolder.createFile('BACKUP-INCOMPLETE.txt', String(error && error.stack || error), MimeType.PLAIN_TEXT); } catch (_) {}
    }
    console.error('ASL backup failed: ' + String(error && error.stack || error));
    throw error;
  } finally {
    lock.releaseLock();
  }
}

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

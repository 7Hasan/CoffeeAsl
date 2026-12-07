/** ASL backup service: configurable database snapshots and weekly full archive. */
function aslBackupEnsureRoot_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('ASL_AUTOMATED_BACKUP_FOLDER_ID');
  let folder;
  try { folder = id ? DriveApp.getFolderById(id) : null; } catch (_) { folder = null; }
  if (!folder) {
    folder = DriveApp.createFolder('ASL_AUTOMATED_BACKUPS');
    folder.setDescription('Private automated backups for ASL Coffee.');
    props.setProperty('ASL_AUTOMATED_BACKUP_FOLDER_ID', folder.getId());
  }
  return folder;
}

function setupAslDailyBackup() {
  return aslAdminBackupConfigure_({ enabled: true, intervalUnit: 'day', intervalValue: 1 });
}

function aslAdminBackupGetStatus_() {
  const props = PropertiesService.getScriptProperties();
  const enabled = props.getProperty('ASL_BACKUP_ENABLED') === 'true';
  const unit = props.getProperty('ASL_BACKUP_INTERVAL_UNIT') || 'day';
  const value = Number(props.getProperty('ASL_BACKUP_INTERVAL_VALUE') || 1);
  const root = aslBackupEnsureRoot_();
  const folders = root.getFolders();
  const history = [];
  while (folders.hasNext()) {
    const folder = folders.next();
    if (folder.getName().indexOf('ASL_BACKUP_') !== 0) continue;
    let manifest = {};
    const files = folder.getFilesByName('backup-manifest.json');
    if (files.hasNext()) {
      try { manifest = JSON.parse(files.next().getBlob().getDataAsString()); } catch (_) {}
    }
    history.push({
      id: folder.getId(),
      name: folder.getName(),
      createdAt: manifest.createdAt || folder.getDateCreated().toISOString(),
      completed: manifest.completed === true,
      fullAssetsBackup: manifest.fullAssetsBackup === true,
      sourceMode: manifest.sourceMode || 'unknown'
    });
  }
  history.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return {
    ok: true,
    enabled: enabled,
    intervalUnit: unit,
    intervalValue: value,
    schedule: enabled ? ('نسخة قاعدة البيانات كل ' + value + ' ' + aslBackupUnitLabel_(unit) + '، ونسخة شاملة أسبوعيًا') : 'النسخ التلقائي متوقف — النسخ اليدوي متاح',
    retentionDays: Number(props.getProperty('ASL_BACKUP_RETENTION_DAYS') || 45),
    maxDatabaseBackups: 288,
    maxFullBackups: 12,
    history: history.slice(0, 30)
  };
}

function aslBackupUnitLabel_(unit) {
  return ({ minute: 'دقيقة', hour: 'ساعة', day: 'يوم', week: 'أسبوع' })[unit] || unit;
}

/**
 * Run this function ONCE from the Apps Script editor as the project owner.
 * It requests the ScriptApp authorization needed to create, inspect and delete
 * time-driven backup triggers. It does not create a scheduled trigger.
 */
function authorizeAslBackupScheduler() {
  ScriptApp.getProjectTriggers();
  return 'تم التحقق من صلاحية جدولة النسخ الاحتياطي. ارجع إلى لوحة أصل واحفظ الجدولة.';
}

function aslAdminBackupConfigure_(config) {
  if (typeof config === 'string') {
    const legacy = String(config).toLowerCase();
    config = legacy === 'manual'
      ? { enabled: false, intervalUnit: 'day', intervalValue: 1 }
      : legacy === 'weekly'
        ? { enabled: true, intervalUnit: 'week', intervalValue: 1 }
        : { enabled: true, intervalUnit: 'day', intervalValue: 1 };
  }
  config = config || {};
  const enabled = config.enabled === true || String(config.enabled) === 'true';
  const unit = String(config.intervalUnit || 'day').toLowerCase();
  const value = Number(config.intervalValue || 1);
  const allowed = {
    minute: [1, 5, 10, 15, 30],
    hour: [1, 2, 4, 6, 8, 12],
    day: Array.from({ length: 30 }, (_, i) => i + 1),
    week: [1, 2, 3, 4]
  };
  if (!allowed[unit] || !Number.isInteger(value) || allowed[unit].indexOf(value) < 0) {
    throw new Error('الفاصل غير مدعوم من Google Apps Script. الدقائق: 1 أو 5 أو 10 أو 15 أو 30؛ الساعات: 1 أو 2 أو 4 أو 6 أو 8 أو 12؛ الأيام: 1 إلى 30؛ الأسابيع: 1 إلى 4.');
  }
  const props = PropertiesService.getScriptProperties();
  aslBackupEnsureRoot_();
  props.setProperty('ASL_BACKUP_ENABLED', enabled ? 'true' : 'false');
  props.setProperty('ASL_BACKUP_INTERVAL_UNIT', unit);
  props.setProperty('ASL_BACKUP_INTERVAL_VALUE', String(value));

  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (['runAslScheduledBackup', 'runAslDailyBackup', 'runAslWeeklyFullBackup'].indexOf(trigger.getHandlerFunction()) >= 0) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  if (enabled) {
    const builder = ScriptApp.newTrigger('runAslScheduledBackup').timeBased();
    if (unit === 'minute') builder.everyMinutes(value).create();
    else if (unit === 'hour') builder.everyHours(value).create();
    else if (unit === 'day') builder.everyDays(value).atHour(3).create();
    else builder.everyWeeks(value).onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).create();
    // A separate weekly full archive protects private files and the website source.
    ScriptApp.newTrigger('runAslWeeklyFullBackup').timeBased()
      .everyWeeks(1).onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(4).create();
  }
  return { ok: true, enabled: enabled, intervalUnit: unit, intervalValue: value };
}

function aslAdminBackupRunNow_() {
  return aslRunBackup_(true, 'manual');
}

function runAslScheduledBackup() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('ASL_BACKUP_ENABLED') !== 'true') return { ok: true, skipped: true };
  return aslRunBackup_(false, 'scheduled_interval');
}

function runAslWeeklyFullBackup() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('ASL_BACKUP_ENABLED') !== 'true') return { ok: true, skipped: true };
  return aslRunBackup_(true, 'scheduled_weekly_full');
}

function aslRunBackup_(full, sourceMode) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('هناك نسخة احتياطية قيد التنفيذ.');
  let folder = null;
  try {
    const props = PropertiesService.getScriptProperties();
    if (typeof ASL_IMAGE_SPREADSHEET_ID === 'undefined' || !ASL_IMAGE_SPREADSHEET_ID) {
      throw new Error('معرّف قاعدة البيانات غير موجود.');
    }
    const now = new Date();
    const stamp = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss');
    const root = aslBackupEnsureRoot_();
    folder = root.createFolder('ASL_BACKUP_' + stamp);
    const copy = DriveApp.getFileById(ASL_IMAGE_SPREADSHEET_ID).makeCopy('ASL_DATABASE_' + stamp, folder);
    const manifest = {
      createdAt: now.toISOString(),
      spreadsheetBackupId: copy.getId(),
      fullAssetsBackup: !!full,
      sourceMode: sourceMode,
      completed: false
    };
    if (full) {
      const receiptId = props.getProperty('ASL_PRIVATE_PAYMENT_RECEIPT_FOLDER_ID');
      const draftsId = props.getProperty('ASL_PRIVATE_IMAGE_FOLDER_ID');
      if (!receiptId || !draftsId) throw new Error('إعداد مجلد سندات الدفع أو مسودات الصور غير مكتمل.');
      manifest.receiptFiles = aslBackupCopyFolderFiles_(DriveApp.getFolderById(receiptId), folder.createFolder('Private payment receipts'));
      manifest.draftFiles = aslBackupCopyFolderFiles_(DriveApp.getFolderById(draftsId), folder.createFolder('Private image drafts'));
      manifest.githubArchive = aslBackupGitHubSource_(props, folder, stamp);
    }
    manifest.completed = true;
    folder.createFile('backup-manifest.json', JSON.stringify(manifest, null, 2), MimeType.PLAIN_TEXT);
    aslBackupPruneOld_(root, Number(props.getProperty('ASL_BACKUP_RETENTION_DAYS') || 45));
    return { ok: true, folderId: folder.getId(), manifest: manifest };
  } catch (error) {
    if (folder) {
      try { folder.createFile('BACKUP-INCOMPLETE.txt', String(error && error.stack || error), MimeType.PLAIN_TEXT); } catch (_) {}
    }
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
  const databaseBackups = [];
  const fullBackups = [];
  while (folders.hasNext()) {
    const folder = folders.next();
    if (!/^ASL_BACKUP_\d{8}_\d{6}$/.test(folder.getName())) continue;
    const created = folder.getDateCreated().getTime();
    if (created < cutoff) {
      folder.setTrashed(true);
      continue;
    }
    let manifest = {};
    const manifests = folder.getFilesByName('backup-manifest.json');
    if (manifests.hasNext()) {
      try { manifest = JSON.parse(manifests.next().getBlob().getDataAsString()); } catch (_) {}
    }
    (manifest.fullAssetsBackup === true ? fullBackups : databaseBackups).push({ folder: folder, created: created });
  }
  databaseBackups.sort((a,b) => b.created-a.created);
  fullBackups.sort((a,b) => b.created-a.created);
  // Bounded retention prevents very frequent schedules (for example every 30 minutes)
  // from creating an unbounded number of Drive spreadsheet copies.
  databaseBackups.slice(288).forEach(x => x.folder.setTrashed(true));
  fullBackups.slice(12).forEach(x => x.folder.setTrashed(true));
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

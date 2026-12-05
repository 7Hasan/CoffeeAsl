# ASL Coffee — backups and recovery

## Configure backups from the admin panel
1. Add the latest `backend/ASL_Backup_Addon.gs` as a new file in the existing Apps Script project.
2. Replace the existing `ASL_ProductAdmin_Addon.gs` with the latest file from this branch so the authenticated admin API exposes backup controls.
3. Save and deploy the existing Apps Script deployment using **Manage deployments → Edit → New version → Deploy**.
4. Open the admin panel and sign in. Open **النسخ الاحتياطي**.
5. Choose one of:
   - **Daily automatic:** database snapshot every day; full backup every Sunday.
   - **Weekly automatic:** full backup every Sunday.
   - **Manual only:** no scheduled trigger; use **إنشاء نسخة الآن** when you choose.
6. Press **حفظ الإعداد**. The first time, Google may request authorization for Drive, Sheets, triggers and external requests.

Scheduled runs are around 03:00 in the Apps Script project timezone. Default retention is 45 days. The private backup root is `ASL_AUTOMATED_BACKUPS`.

## What's in each backup
- Daily snapshot: full copy of the Google Sheets database.
- Full weekly or manual snapshot: database, private payment receipts, private image drafts, and ZIP archive of the GitHub branch `feat/store-foundation`.
- The manifest records whether the backup completed. Failed runs leave `BACKUP-INCOMPLETE.txt` and do not prune old backups.

## Restore the database
1. Open the chosen dated backup folder in Google Drive.
2. Open `ASL_DATABASE_...` and copy its spreadsheet ID from the URL.
3. In Apps Script, run:
   `restoreAslDatabaseBackup('BACKUP_SPREADSHEET_ID', 'RESTORE_ASL_DATABASE')`
4. This replaces all tabs in the live spreadsheet with the backup tabs, keeping the live spreadsheet ID unchanged.

## Restore private payment receipts
1. Copy the ID of the dated backup folder containing `Private payment receipts`.
2. Run:
   `restoreAslPrivateReceiptsFromBackup('BACKUP_FOLDER_ID', 'RESTORE_ASL_RECEIPTS')`
3. The function restores missing private files and reconnects their IDs in the Orders sheet.

## Restore private image drafts
1. Copy the ID of the dated backup folder containing `Private image drafts`.
2. Run:
   `restoreAslPrivateImageDraftsFromBackup('BACKUP_FOLDER_ID', 'RESTORE_ASL_IMAGE_DRAFTS')`

## Restore the website
For normal code mistakes, revert the relevant commit on `feat/store-foundation` using GitHub history. The weekly ZIP archive is a second recovery copy. Never push recovery changes to `main`.

## Important limits and safety
- The Apps Script editor source itself (especially the original `Code.gs`) is not included in the GitHub ZIP. Keep a separate private copy of Apps Script source. Never put passwords, tokens, or Script Properties in Git.
- Full backups copy customer payment receipts and private drafts. Keep the Drive backup folder private and monitor storage.
- A full restore replaces the live database tabs. Test recovery first on a duplicate spreadsheet, not the production spreadsheet.
- A backup is not verified until a restore test has succeeded.

# ASL Coffee — backups and recovery

## Automatic schedule
1. Add `ASL_Backup_Addon.gs` to the existing Apps Script project.
2. Run `setupAslDailyBackup()` once from the Apps Script editor and approve the requested Google Drive / Sheets / external-request permissions.
3. A time trigger runs daily around 03:00 in the Apps Script project's timezone.
4. Every run creates a private Google Sheets snapshot. Every Sunday it also archives the GitHub branch, private payment receipts, and private image drafts.
5. Backups older than 45 days are moved to Drive trash after a successful backup.

The backup root is `ASL_AUTOMATED_BACKUPS`. Keep it private. A failed run writes `BACKUP-INCOMPLETE.txt` and does not prune old backups.

## Restore the database
1. Open the chosen dated backup folder in Google Drive.
2. Open the file named `ASL_DATABASE_...` and copy its spreadsheet ID from the URL.
3. In Apps Script, run:
   `restoreAslDatabaseBackup('BACKUP_SPREADSHEET_ID', 'RESTORE_ASL_DATABASE')`
4. This replaces every tab in the live spreadsheet with the backup tabs. It does not change the live spreadsheet ID used by the store.

## Restore payment receipts
1. Open the dated backup folder ID (the parent folder containing `Private payment receipts`).
2. In Apps Script, run:
   `restoreAslPrivateReceiptsFromBackup('BACKUP_FOLDER_ID', 'RESTORE_ASL_RECEIPTS')`
3. The function copies missing private receipt files back and reconnects their IDs in the Orders sheet.

## Restore private image drafts
1. Open the dated backup folder ID (the parent folder containing `Private image drafts`).
2. In Apps Script, run:
   `restoreAslPrivateImageDraftsFromBackup('BACKUP_FOLDER_ID', 'RESTORE_ASL_IMAGE_DRAFTS')`

## Restore the website
GitHub keeps the branch history and the weekly backup contains a ZIP of the branch and published product images. For normal code mistakes, use GitHub's commit history to revert the bad commit on `feat/store-foundation`. For a full archive restore, download and extract the ZIP, then restore the files to the same branch. Never push recovery changes to `main`.

## Important limits
- This does not export the Apps Script editor project source itself. Keep a separate source copy of the existing `Code.gs` and add-on files in a private repository/folder; do not put secrets or Script Properties in source control.
- Weekly full backups duplicate private receipts and image drafts, so monitor Google Drive storage.
- A backup is only trustworthy after a restore test. Test using a duplicate spreadsheet before relying on a production restore.

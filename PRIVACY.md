# Privacy and data handling

FitLedger stores the entries needed for your ledger, including health categories you choose to import. Imported records include their source and a source record identifier or a source-specific daily ID. FitLedger reads the categories you select. Disconnecting stops imports. Use platform health settings to revoke OS access.

The app stores work in device storage until sync. Native session tokens are stored separately using SecureStore. Browser sessions and cached ledger data live in origin-scoped storage. Normal sign-out clears the signed-out ledger cache after pending edits are synced. Do not sign in with sensitive records on a shared browser profile.

When you submit a coach question, the coach can send that question, recent chat turns, and limited derived figures to OpenAI. It does not send account credentials or provide database access. You can turn off the coach in Settings. A photo or voice submission transfers the selected media for processing. FitLedger does not retain raw scanner media server-side. Camera frames for the experimental form tool stay in the browser.

Export JSON from Settings. It includes recorded data and photo metadata. Progress photos remain in the private bucket and can be viewed separately. The confirmed delete-account flow is designed to remove the account’s photo objects before deleting the Supabase account and cascading records. [AI provider data controls](https://developers.openai.com/api/docs/guides/your-data/)

Exercise evidence clips are silent and saved locally only after you confirm. The video and its rep estimate stay in the device or browser library. Use the clip controls to export or delete it. Removing the app or clearing browser storage can remove local clips. If you share a clip, the app you choose receives a copy.

TITLE
quickMove to new folder html conversion + optional category picker

When quickMove creates a subfolder, the current prompt offers **Also create a QuickFolders Tab**. The tab goes into the currently selected category. For example, creating `Shopping → IT Hub` while viewing **Daily** adds the tab to **Daily**, even if it belongs in another category.

### Expected behavior

- Replace the native prompt in this flow with an HTML extension dialog. Keep the proposed folder name editable and the **Also create a QuickFolders Tab** checkbox unchecked by default.
- When at least one named category exists, show **Add to Category** with the current category selected when applicable. Enable the picker when the checkbox is checked. Omit the picker if there are no named categories.
- Bring the dialog back into focus for its first three focus losses. It can still be moved aside or dismissed with **Cancel** or Escape.
- Create the tab in the chosen category while keeping the current toolbar category selected. With the box unchecked, create the mail folder and continue quickMove without adding a tab.

### Folder creation and move ordering

Use the existing NotifyTools bridge to request folder creation in the background. Use the standard MailExtension `browser.folders.create(parent, name)` API and await its result before continuing. On ESR 140, the API resolves after a `folderAdded` notification matched by parent, so also verify that the returned child belongs to the requested parent and has the requested name. Pass the confirmed destination to the existing quickMove logic. [MailExtension folder API](https://webextension-api.thunderbird.net/en/mv2/folders.html#folders-create) · [ESR 140 implementation](https://hg-edge.mozilla.org/releases/comm-esr140/raw-file/tip/mail/components/extensions/parent/ext-folders.js)

If the dialog is cancelled, creation fails, or the exact destination cannot be confirmed, keep the source messages in place and preserve the quickMove queue. Add the optional tab only after the folder is confirmed.

### Acceptance checks

- With **Daily** selected, use quickMove to create `Shopping → IT Hub`, choose a different category, and verify that the messages move into **IT Hub** and the new tab appears in the chosen category. **Daily** should stay selected.
- Test with local and IMAP folders, including a slow IMAP creation. Verify that neither the move nor the tab creation starts before the exact child folder is ready.
- Cancel the dialog and exercise a folder creation failure. Verify that the source messages and the queue remain intact.
- Test with the checkbox unchecked and verify that the picker is disabled. Verify that it is hidden with zero named categories and can be enabled with one. Folder creation and the subsequent move should work in each case.

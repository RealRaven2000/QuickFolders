# quickMove to a new folder

```mermaid
sequenceDiagram
  participant B as Background / HTML
  participant X as XPCOM / legacy window

  Note over X: 1. Activate Create subfolder
  X->>B: 2. NotifyTools request
  Note over B: Open the HTML dialog
  Note over B: 3. Submit name and tab options
  B->>X: 4. getMailFolderFromUri(parentUri)
  X-->>B: Parent MailFolder or account root
  Note over B: Await creation or<br/>reuse an existing child
  Note over B: 5. Verify name, account, and parent
  B->>X: 6. getChildFolderUri(parentUri, child.id)
  X-->>B: Native nsIMsgFolder.URI
  B-->>X: 7. uri, createTab, category
  Note over X: 8. Resolve native child<br/>and recheck queue
  Note over X: 9. Add a QuickFolders tab if requested
  Note over X: 10. Run the existing quickMove
```

## What each step passes

1. **Search result → creation command**  
   The **Create subfolder** row has no destination URI. Clicking it or pressing
   Enter runs its command with the native parent folder and proposed child name.

2. **Legacy window → background → dialog**  
   The window calls NotifyTools with `func: "createFolderFromDialog"`,
   `parentUri`, `parentName`, `folderName`, `categories`, and
   `currentCategory`. The popup URL contains only a request ID. The dialog uses
   it to load the parent label, proposed name, and category options.

3. **Dialog → background**  
   The dialog submits the request ID, `folderName`, `createTab`, and
   `category`. When any named categories exist, the picker is visible and
   becomes enabled when tab creation is checked.

4. **Background → Thunderbird folder API**  
   `Utilities.getMailFolderFromUri(parentUri)` resolves the native parent
   into a MailExtension folder or identifies the account root. The background
   reuses an exact existing child or awaits
   `browser.folders.create(destination, folderName)`.

5. **Thunderbird → background**  
   Thunderbird returns a `MailFolder`. The background checks its name and
   account, then checks its parent with `browser.folders.getParentFolders()`.
   Manifest V2 omits the account root from that parent list.

6. **Background → Utilities experiment**  
   `getChildFolderUri(parentUri, child.id)` enumerates the native parent's
   direct children and matches the MailExtension ID. It returns the matched
   native child's `nsIMsgFolder.URI`.

7. **Background → original legacy window**  
   NotifyTools returns `{ uri, createTab, category }`. The URI is the native
   URI from Thunderbird.

8. **Legacy window verifies the handoff**  
   It finds the direct child with that URI under the original parent and
   verifies that the quickMove queue and source tab still match the request.

9. **Legacy window → QuickFolders tab model**  
   If requested, it calls `Model.addFolder(folder, category, false)` with
   the native folder. The selected toolbar category stays in place.

10. **Legacy window → existing move code**  
    It calls `quickMove.execute(folder.URI, parentFolder.name, folder)`. The
    arguments are the native destination URI, the parent folder name, and the
    native destination folder object.

Cancelling closes the dialog and returns `{ cancelled: true }`. Creation
failure, an unconfirmed destination, or a changed queue stops the flow before
the move.

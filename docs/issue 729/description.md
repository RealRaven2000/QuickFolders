## QuickFolders does nothing when you choose Download All [imap]

On Thunderbird 140 ESR, right-click a QuickFolders tab for a non-Inbox IMAP folder and choose **Download All [imap]**. Nothing happens because the shared menu dispatcher has no handler for the item.

The unpatched debug log shows the command reaching the dispatcher:

```text
QuickFolders 11:53:24.607  [2081172 ms]
 command event from popup - QI.clickHandler()
 label=Download All [imap] quickfolders-util.js:1442:13
QuickFolders 11:53:24.607  [0 ms]
 No emergency handler for this event type. quickfolders-util.js:1442:13
```

The fix renames the command to **Download Folder** and routes mouse and keyboard activation through the same command event. It calls Thunderbird's `downloadAllForOffline()` once on the folder whose menu was opened, even if a different folder is selected. Thunderbird fetches eligible missing message bodies for offline use.

If the current window has no `msgWindow`, QuickFolders checks the enclosing window and the most recent main mail window. Thunderbird accepts `null` when no message window is available.

To verify, leave another folder selected and run **Download Folder** on an IMAP folder with uncached messages. Go offline and confirm those messages open. Repeat with fresh uncached messages using the arrow keys and **Enter**.

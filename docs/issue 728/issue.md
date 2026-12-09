A user reported that dragging messages between folders stopped working after updating to Thunderbird 162. Moving messages with the **Move To** menu still works.

A test dragging the reporter's message onto a QuickFolders tab for a POP3 Inbox produced this error:

```text
QuickFolders: Exception in drop -moveMessages… ReferenceError: msgWindow is not defined
```

The drop handler received a drag session and identified the Inbox as the target, but `QuickFolders.Util.moveMessages()` failed while resolving `msgWindow`, before calling the copy service.

## Steps to reproduce

1. Open a message in Thunderbird 162.
2. Drag the message onto the QuickFolders tab for a POP3 Inbox.
3. Check whether the message moves and inspect the Error Console.

**Expected:** The message moves to the folder represented by the tab.

**Actual:** In the failing test, the move stops with the `ReferenceError` above.

## Test results

- Thunderbird 162.0b4 (64-bit): dragging a message onto a tab for a folder with a subfolder succeeded.
- Using Thunderbird 162.0 Release (online since this morning) A second test, dragging an email onto a POP3 Inbox tab, produced the error above. The difference between the two results needs investigation.
- The current development code includes a change to pass the window to `getCurrentSession()`. The successful test therefore does not establish whether the released 6.19 build works in the same scenario.

The reporter's QuickFolders version and whether they used a QuickFolders tab or Thunderbird's folder pane still need confirmation.

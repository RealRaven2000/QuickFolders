# Investigation notes

## Evidence

- `tests/drag-to-tab-162/console-01.log`: Thunderbird 162.0b4 (64-bit), message successfully moved onto the `discord` folder tab. The folder had a `dd-test` subfolder; the drop was on the tab, not the subfolder menu. The log shows a drag session and message-added events.
- `tests/drag-to-tab-162/console-02.log`: dropping the reporter's message onto a POP3 Inbox tab reached `buttonDragObserver.drop` and logged `ReferenceError: msgWindow is not defined`. The target was Inbox. The log does not establish why this differed from the first test.
- `QuickFolders.Util.moveMessages()` resolves `top?.msgWindow || msgWindow` before its `try` block. If the first value is absent and the global binding is undefined, the fallback throws before `MailServices.copy.copyMessages()` is called.
- The development changes pass `window` to `getCurrentSession()` at the existing call sites. Mozilla changed drag sessions to be associated with a window; this is a possible compatibility concern, but the second log shows that obtaining a session alone does not resolve the move failure.

Console log in 162 Release:

```log
QuickFolders 11:5:1.971  [7484 ms]   
 buttonDragObserver.dragLeave! active element: 
<browser id="mail3PaneTabBrowser1" flex="1" src="about:3pane" autocompletepopup="PopupAutoComplete" messagemanagergroup="single-page">
quickfolders-util.js:1441:13
QuickFolders 11:5:2.69  [98 ms]   
 buttonDragObserver.dragLeave! active element: 
<browser id="mail3PaneTabBrowser1" flex="1" src="about:3pane" autocompletepopup="PopupAutoComplete" messagemanagergroup="single-page">
quickfolders-util.js:1441:13
QuickFolders 11:5:3.33  [964 ms]   
 dragSession =  
XPCWrappedNative_NoHelper { canDrop: Getter & Setter, sourceNode: Getter, numDropItems: Getter, QueryInterface: QueryInterface(), onlyChromeDrop: Getter & Setter, dragAction: Getter & Setter, sourceWindowContext: Getter & Setter, sourceTopWindowContext: Getter & Setter, triggeringPrincipal: Getter & Setter, policyContainer: Getter & Setter, … }
quickfolders-util.js:1441:13
QuickFolders: Exception in drop -moveMessages… ReferenceError: msgWindow is not defined
QuickFolders 11:5:3.35  [2 ms]   
 buttonDragObserver.drop DropTarget = toolbarbutton0  Target Folder:Inbox quickfolders-util.js:1441:13

```

## Version context

- The 6.19 release manifest has `strict_max_version` set to `162.*`; its original code calls `getCurrentSession()` without a window.
- The 6.18.2 release manifest has a ceiling of `160.*`. The user found an ATN compatibility setting of `161.*` for 6.16.2, illustrating that ATN compatibility overrides can differ from tagged manifests.
- 6.18.2 included a drag-and-drop fix for Thunderbird 159's removal of `messenger.msgHdrFromURI()`; the reporter's installed version remains unknown.

## Follow-up

- Confirm the exact Thunderbird and QuickFolders build used for the failing test, and whether the same scenario fails with the published 6.19 build.
- Identify the supported replacement for the message-window argument in Thunderbird 162 while preserving compatibility with supported older versions and user-action/undo behavior.
- Retest moves and copies to folder tabs and subfolder menus, including the POP3 Inbox scenario, after a fix.
- Asked the reporter for their QuickFolders version and whether the target was a QuickFolders tab or Thunderbird's folder pane.

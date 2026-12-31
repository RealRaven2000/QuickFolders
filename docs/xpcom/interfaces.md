# QuickFolders privileged API inventory

Declared Thunderbird range in this checkout: `140.0` through `163.*`.

Follow the privileged API checking workflow in the global `xpcom.md`.

This starting index comes from explicit interface and service references
in tracked source outside the top-level documentation and test trees.
Verify the shipped load paths and resolve service aliases, dynamic
lookups, callback interfaces, and remaining member signatures before
using this as a complete compatibility inventory.

## Quick Filter search field

`Utilities.getQuickFilterSearchText(tabId)` and `Utilities.blurQuickFilterSearch(tabId)` resolve the mail tab with `tabManager.get(tabId)` and look up `qfb-qs-textbox` in the tab's `chromeBrowser.contentDocument`. The `search-bar` custom element exposes a read-only `value` string and an open shadow root. The blur method uses standard DOM `activeElement.blur()` to release the input's focus before Thunderbird applies a new term through `mailTabs.setQuickFilter()`.

The shipped `ext-mailTabs.js`, `about3Pane.xhtml`, and `search-bar.mjs` confirm these hooks in both builds below. In each, `setQuickFilter()` calls `overrideSearchTerm()`, which can refuse to replace a focused, nonempty input.

| Thunderbird | Build ID | Comm revision | Gecko revision |
| --- | --- | --- | --- |
| 140.15.0 ESR | `20260828005046` | `07b07d600bccd509bdf75bad761310fd95cc928d` | `1ace7e56a446a26f61ef013ac6967e8186f47704` |
| 162.0 Release | `20261203224436` | `4f1c76d0853703f391527c838ebf861567971702` | `29183ffe834af8f8622376858e079aa4585c2c1f` |

The source checks use the installed application archives. The Find Related unit test covers preserving edits, clearing the field, opting out, and using two mail tabs. Live Thunderbird testing of the experimental bridge is pending.

## Settings toolbar preview

In both pinned builds above, `specialTabs.js` assigns the content tab's browser to `tabInfo.browser`, and `tabmail.js` exposes the active native tab through `currentTabInfo` and calls the add-on's tab monitor. `Utilities.displayMainToolbar()` checks the active native tab and its `browser.currentURI.spec` before showing a preview. The hide state is in a `WeakMap` keyed by that native tab. `MozXULElement.parseXULToFragment()` declares the HTML namespace used by the keyboard-accessible preview buttons in both builds.

## Explicit XPCOM interface references

| Interface | Source references |
| --- | --- |
| `nsIClipboardHelper` | [html/tab-props.js](../../html/tab-props.js) |
| `nsIDOMElement` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `nsIDOMWindow` | [chrome/content/quickfolders-bookmarks.js](../../chrome/content/quickfolders-bookmarks.js) |
| `nsIDragService` | [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `nsIExternalProtocolService` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `nsIFile` | [chrome/content/api/Utilities/implementation.js](../../chrome/content/api/Utilities/implementation.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `nsIFilePicker` | [chrome/content/api/Utilities/implementation.js](../../chrome/content/api/Utilities/implementation.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `nsIFileURL` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `nsIFolderListener` | [chrome/content/scripts/qf-messenger.js](../../chrome/content/scripts/qf-messenger.js) |
| `nsIImapIncomingServer` | [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js) |
| `nsIInterfaceRequestor` | [chrome/content/quickfolders-bookmarks.js](../../chrome/content/quickfolders-bookmarks.js) |
| `nsIIOService` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `nsIJunkMailPlugin` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `nsIMsgCompType` | [chrome/content/quickfolders-composer.js](../../chrome/content/quickfolders-composer.js) |
| `nsIMsgDBHdr` | [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/quickfolders-filterWorker.js](../../chrome/content/quickfolders-filterWorker.js) |
| `nsIMsgFilterList` | [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `nsIMsgFolder` | [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `nsIMsgIdentity` | [chrome/content/qf-advancedTab.js](../../chrome/content/qf-advancedTab.js), [chrome/content/quickfolders-composer.js](../../chrome/content/quickfolders-composer.js), [chrome/content/quickfolders-register-dlg.js](../../chrome/content/quickfolders-register-dlg.js) |
| `nsIMsgIncomingServer` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `nsIMsgLocalMailFolder` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `nsIMsgSearchSession` | [chrome/content/quickfolders-bookmarks.js](../../chrome/content/quickfolders-bookmarks.js) |
| `nsIMsgSearchValue` | [chrome/content/quickfolders-filterWorker.js](../../chrome/content/quickfolders-filterWorker.js) |
| `nsIParserUtils` | [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `nsIScriptError` | [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `nsISubstitutingProtocolHandler` | [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js) |
| `nsISupportsString` | [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `nsITimer` | [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js) |
| `nsITransferable` | [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `nsIURI` | [chrome/content/quickfolders-folderTree.js](../../chrome/content/quickfolders-folderTree.js), [chrome/content/quickfolders-model.js](../../chrome/content/quickfolders-model.js) |
| `nsIUrlListener` | [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |

## Privileged service references to resolve

| Service reference | Source references |
| --- | --- |
| `MailServices.accounts` | [chrome/content/api/Utilities/implementation.js](../../chrome/content/api/Utilities/implementation.js), [chrome/content/quickfolders-composer.js](../../chrome/content/quickfolders-composer.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-model.js](../../chrome/content/quickfolders-model.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `MailServices.copy` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `MailServices.folderLookup` | [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `MailServices.headerParser` | [chrome/content/quickfolders-filterWorker.js](../../chrome/content/quickfolders-filterWorker.js) |
| `MailServices.mailSession` | [chrome/content/scripts/qf-messenger.js](../../chrome/content/scripts/qf-messenger.js) |
| `MailServices.messageServiceFromURI` | [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/quickfolders-bookmarks.js](../../chrome/content/quickfolders-bookmarks.js), [chrome/content/quickfolders-quickMove.js](../../chrome/content/quickfolders-quickMove.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `MailServices.mfn` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `MailServices.sys` | [chrome/content/api/Utilities/implementation.js](../../chrome/content/api/Utilities/implementation.js), [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/quickfolders-bookmarks.js](../../chrome/content/quickfolders-bookmarks.js), [chrome/content/quickfolders-composer.js](../../chrome/content/quickfolders-composer.js), [chrome/content/quickfolders-filterWorker.js](../../chrome/content/quickfolders-filterWorker.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-model.js](../../chrome/content/quickfolders-model.js), [chrome/content/quickfolders-quickMove.js](../../chrome/content/quickfolders-quickMove.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js), [chrome/content/scripts/qf-messenger.js](../../chrome/content/scripts/qf-messenger.js) |
| `MailServices.tags` | [chrome/content/quickfolders-filterWorker.js](../../chrome/content/quickfolders-filterWorker.js) |
| `Services.appinfo` | [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js), [chrome/content/quickfolders-ui-fixes.js](../../chrome/content/quickfolders-ui-fixes.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `Services.clipboard` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `Services.console` | [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js) |
| `Services.focus` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `Services.io` | [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-model.js](../../chrome/content/quickfolders-model.js) |
| `Services.jsm` | [chrome/content/api/NotifyTools/implementation.js](../../chrome/content/api/NotifyTools/implementation.js), [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js), [chrome/content/quickfolders-ui-fixes.js](../../chrome/content/quickfolders-ui-fixes.js), [chrome/content/scripts/notifyTools.js](../../chrome/content/scripts/notifyTools.js) |
| `Services.locale` | [chrome/content/filterTemplate.js](../../chrome/content/filterTemplate.js) |
| `Services.logins` | [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js) |
| `Services.obs` | [chrome/content/api/NotifyTools/implementation.js](../../chrome/content/api/NotifyTools/implementation.js), [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js), [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/scripts/notifyTools.js](../../chrome/content/scripts/notifyTools.js), [chrome/content/scripts/qf-3pane.js](../../chrome/content/scripts/qf-3pane.js), [chrome/content/scripts/qf-messenger.js](../../chrome/content/scripts/qf-messenger.js) |
| `Services.prefs` | [chrome/content/api/LegacyPrefs/implementation.js](../../chrome/content/api/LegacyPrefs/implementation.js), [chrome/content/api/Utilities/implementation.js](../../chrome/content/api/Utilities/implementation.js), [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-preferences.js](../../chrome/content/quickfolders-preferences.js), [chrome/content/quickfolders-storage.js](../../chrome/content/quickfolders-storage.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js), [chrome/content/scripts/qf-3pane.js](../../chrome/content/scripts/qf-3pane.js) |
| `Services.prompt` | [chrome/content/api/Utilities/implementation.js](../../chrome/content/api/Utilities/implementation.js), [chrome/content/quickfolders-bookmarks.js](../../chrome/content/quickfolders-bookmarks.js), [chrome/content/quickfolders-folder-category-dlg.js](../../chrome/content/quickfolders-folder-category-dlg.js), [chrome/content/quickfolders-folderTree.js](../../chrome/content/quickfolders-folderTree.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `Services.scriptloader` | [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js), [chrome/content/scripts/qf-3pane.js](../../chrome/content/scripts/qf-3pane.js), [chrome/content/scripts/qf-composer.js](../../chrome/content/scripts/qf-composer.js), [chrome/content/scripts/qf-filterlist.js](../../chrome/content/scripts/qf-filterlist.js), [chrome/content/scripts/qf-messageWindow.js](../../chrome/content/scripts/qf-messageWindow.js), [chrome/content/scripts/qf-messenger.js](../../chrome/content/scripts/qf-messenger.js), [chrome/content/scripts/qf-searchDialog.js](../../chrome/content/scripts/qf-searchDialog.js) |
| `Services.scriptSecurityManager` | [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `Services.vc` | [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js) |
| `Services.wm` | [chrome/content/api/Utilities/implementation.js](../../chrome/content/api/Utilities/implementation.js), [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js), [chrome/content/qf-advancedTab.js](../../chrome/content/qf-advancedTab.js), [chrome/content/quickfolders.js](../../chrome/content/quickfolders.js), [chrome/content/quickfolders-bookmarks.js](../../chrome/content/quickfolders-bookmarks.js), [chrome/content/quickfolders-composer.js](../../chrome/content/quickfolders-composer.js), [chrome/content/quickfolders-filterWorker.js](../../chrome/content/quickfolders-filterWorker.js), [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js), [chrome/content/quickfolders-util.js](../../chrome/content/quickfolders-util.js), [html/tab-props.js](../../html/tab-props.js) |
| `Services.ww` | [chrome/content/quickfolders-interface.js](../../chrome/content/quickfolders-interface.js) |
| `Services.xulStore` | [chrome/content/api/WindowListener/implementation.js](../../chrome/content/api/WindowListener/implementation.js) |

## Thunderbird 162 review case

- #728. `MailServices.copy` exposes `nsIMsgCopyService`. The sixth
  argument of `copyMessages()` changed from an `nsIMsgWindow` to
  `interactive: boolean` in Thunderbird 162. The call still takes seven
  arguments. `QuickFolders.Util.moveMessages()` passes `true` from 162
  onward and a message window or `null` on older versions.
  [Upstream change](https://bugzilla.mozilla.org/show_bug.cgi?id=2087437#c37)
  · [Call site](../../chrome/content/quickfolders-util.js#L1002)

| Position | Upstream parameter (162+) | XPIDL type |
| --- | --- | --- |
| 1 | `srcFolder` | `nsIMsgFolder` |
| 2 | `messages` | `Array<nsIMsgDBHdr>` |
| 3 | `dstFolder` | `nsIMsgFolder` |
| 4 | `isMove` | `boolean` |
| 5 | `listener` | `nsIMsgCopyServiceListener` |
| 6 | `interactive` | `boolean` |
| 7 | `allowUndo` | `boolean` |

[Current declaration](https://searchfox.org/comm-central/source/mailnews/base/public/nsIMsgCopyService.idl#102)

## #738 Tab properties window ownership

The *Tab Specific Properties* experiment in `chrome/content/api/Utilities/implementation.js` uses the native Thunderbird tab captured by `onAdvancedProperties` in `chrome/content/quickfolders-interface.js`. The ID is local to the originating mail window. Zero is a valid tab ID.

| Thunderbird tabmail hook | Arguments and result |
| --- | --- |
| `tabmail.registerTabMonitor(monitor)` | JavaScript monitor object, returns void. Registration calls `onTabSwitched(currentTabInfo, null)` immediately when tabs exist. |
| `monitor.onTabSwitched(tab, oldTab)` | Native tab info and previous native tab info or null, returns void. Compare the first argument with the captured tab object. |
| `monitor.onTabClosing(tab)` | Native tab info, returns void. Close the popup only for its owner. |
| `tabmail.unregisterTabMonitor(monitor)` | Same monitor object, returns void. Called on popup unload. |

| Native popup interface | Declaration and use |
| --- | --- |
| `popup.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow)` | `nsISupports.QueryInterface(in nsIIDRef uuid)` returns the requested interface. The receiver is inferred from the popup host. |
| `nsIBaseWindow.visibility` | Read/write boolean. Assign `!hidden` in `onTabSwitched` to preserve the loaded form and its draft. |

Checked the tab monitor callbacks in the installed Thunderbird 162.0 desktop build 20261203224436, Thunderbird revision `4f1c76d0853703f391527c838ebf861567971702`, Gecko revision `29183ffe834af8f8622376858e079aa4585c2c1f`. The [Gecko declaration](https://searchfox.org/mozilla-central/source/widget/nsIBaseWindow.idl) defines visibility. ESR 140 and native hide/show behavior still need verification. Check switching away, returning with edits intact, and closing the originating tab while the popup is hidden.

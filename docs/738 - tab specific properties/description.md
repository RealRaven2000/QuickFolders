# Open Tab Specific Properties in an HTML panel beneath the QuickFolders tab

In Thunderbird 162.0 (64-bit), the *Advanced Properties* dialog for a QuickFolders tab stacks the email fields, tab behavior and custom styles vertically. In Thunderbird Daily 164.0a1 (2026-12-30, 64-bit), the dialog can grow to about twice the width. Headings sit beside the controls and some checkboxes are separated from their labels. The examples use different themes and tabs, so the exact trigger still needs investigation.

## Proposed interaction

Open *Tab Specific Properties* directly below the tab being edited, over Thunderbird’s three-pane window. Keep the tab visible and point to it from the panel header. Show the tab name and categories so the user can check which settings they are editing.

Replace the mixed XUL and HTML layout in `chrome/content/quickfolders-advanced-tab-props-new.xhtml` with a standard HTML form and scoped CSS. Use a consistent preferred width, shift the panel inside the window near the right edge, and let the form scroll on short screens. Keep the actions visible.

### Optional: Keep the properties window on top

Keep *Tab Specific Properties* above the originating Thunderbird window until the user closes it. This lets users interact with the mail window and see the effect of *Apply* without losing the editor behind it. Keep keyboard focus wherever the user clicks and allow unrelated applications to cover the popup.

Check whether the standard MailExtension windows API can establish this relationship. If necessary, investigate a narrowly scoped experiment that associates the popup with its parent window. Avoid repeatedly forcing focus back to the popup. If the platform cannot keep it above its parent, fall back to normal window behavior.

Test switching between two Thunderbird windows, minimizing and restoring the parent, and closing the parent while the editor is open. Verify that closing the popup releases the window relationship.

## What to verify

- Preserve the default sender, recipient and subfolder settings, all four tab behavior options, custom CSS, color picker and palette selection.
- Preserve existing settings, licensing checks and the behavior of *Apply*, *OK* and *Reset to Defaults*. Closing or pressing Escape should discard unapplied edits and return focus to the originating tab.
- Test light and dark themes, keyboard navigation, long translated labels, increased text size and tabs at both ends of the toolbar on release and Daily.

The [interactive prototype](prototype/tab-properties.html) uses sample mail and in-memory settings. Select a different QuickFolders tab to compare panel positions.

## Proposed message flow for #738

The HTML preview already opens through NotifyTools and shows the originating tab’s name, categories and colors. The following steps would connect the form to the live model. The popup edits one entry. The background writes the complete `model.folders` array to `browser.storage.local` once per successful change.

### 1. Open from the three-pane window

1. **Legacy menu handler** — In `QuickFolders.Interface.onAdvancedProperties()`, resolve the clicked tab while the context menu still has its trigger node. Capture the folder URI, display name, categories and screen coordinates. Call `button.ownerDocument.defaultView.getComputedStyle(button)` while the tab is visible and copy `background`, `backgroundImage`, `backgroundColor` and `color` into a plain object. Keep the existing feature and license checks.
2. **NotifyTools** — Include the folder URI and style snapshot in the existing `previewTabProperties` request. Send plain data through `notifyBackground()`. Keep the Thunderbird folder object, DOM node and live model entry in the originating window.
3. **Background** — Create a short-lived edit session keyed by an opaque ID and associate it with the folder URI, originating window and style snapshot. The background simply forwards the appearance data without needing privileged access to the toolbar. Pass the ID to the HTML page through the URL fragment. Open the popup with `messenger.windows.create()` and retain its window ID for cleanup.

### 2. Load the form

1. **HTML popup** — On startup, send `getTabProperties` with the session ID through `messenger.runtime.sendMessage()`. Register this proposed command and the save command in the background’s `msg_commands` list.
2. **Background** — Validate the session and sender, read the latest stored `model.folders`, and find the entry by URI. Other windows can write the model through `QuickFolders.Preferences.cache.storeModel()`, so check storage freshness before relying on the background cache. If the tab has disappeared, tell the popup and disable saving.
3. **Background** — Return a copy of the editable fields, display context and captured tab styles. Resolve available sender identities through the standard MailExtension accounts API. Keep the original values for conflict detection.
4. **HTML popup** — Style the HTML header beneath the native title bar using the tab background color and gradient. Use the background shorthand for positioning and sizing where safe. Skip external and privileged image URLs. Prefer the tab text color if it provides sufficient contrast against the background, otherwise choose black or white. Apply the same foreground to the tab name, categories and close button.
5. **HTML popup** — Populate the controls from `fromIdentity`, `toAddress`, `flags`, `cssBack`, `cssColor` and `customPalette`. Keep edits in the form until the user chooses *Apply* or *OK*. *Reset to Defaults* changes the draft only.

### 3. Apply or accept changes

1. **HTML popup** — Send `saveTabProperties` with the session ID and changed fields only. Represent cleared values explicitly. Send individual behavior changes so unrelated flag bits survive. Disable repeat submissions while awaiting the reply.
2. **Background** — Validate the allowed fields and licensing constraints. Read the latest array again inside the save operation. Locate the entry by URI even if tabs have been reordered. Reject a missing entry or a conflicting change to the same field and keep the draft open. Merge other changes into a fresh copy, preserving tab order, unrelated properties and all other entries.
3. **Storage** — Await `Preferences.setModelFolders(folders)`. It updates the background model before the storage write completes, so restore the previous background model on failure as the existing `storeFolderEntries` handler does. Report the error to the popup and skip the refresh. Coordinate concurrent model writers so a stale full-array write cannot undo another edit.

### 4. Refresh every open window after persistence succeeds

1. **Background → NotifyTools** — Broadcast one proposed `tabPropertiesSaved` event through `messenger.NotifyTools.notifyExperiment()` with the committed folder snapshot and affected URI. Keep this notification separate from the popup’s save reply.
2. **Three-pane listener** — Register the event in `chrome/content/scripts/qf-messenger.js`. In each window, replace `QuickFolders.Preferences.cache._model.folders` with a window-local copy before calling `QuickFolders.Interface.updateAllTabs()`. That method calls `loadFolderEntries()`, rebuilds the model with `initTabsFromEntries()` and redraws the tabs. Verify that custom styles refresh as well. Avoid calling `Model.update()` here because it writes the array back and sends another notification.
3. **Background → HTML popup** — Return the committed values as the new baseline. *Apply* keeps the popup open. *OK* closes it after success. If a refresh fails after storage succeeds, report the refresh problem separately so the user knows the edit was saved.

### 5. Close and verify

- **Popup and background** — *Close* or Escape discards only unapplied edits. Release the session on `windows.onRemoved`, including when the native caption button closes the popup. Restore focus to the originating tab where possible.
- **Two-window test** — Open properties in one window, reorder another tab in the second, then apply a change. Check both windows, make a further edit from the second window and restart Thunderbird. Both edits and the new order should survive.
- **Failure cases** — Test a deleted or renamed folder URI, two editors changing the same field, a failed storage write and closing after *Apply*. Verify that a stale popup cannot recreate a deleted tab or silently overwrite another edit.

The existing NotifyTools bridge can carry this sequence. The folder paste and restore code in `chrome/content/api/Utilities/implementation.js` already demonstrates the cache-before-redraw order. Its *finish* action depends on a paste session, so keep the properties flow independent of that action.

### Future reuse of the color picker

For *Bling My Tabs*, reuse the color editor from *Tab Properties* in a popup anchored to the clicked or keyboard-focused swatch. Measure the space above, below and beside the swatch, then place the panel on the side with room, keeping the swatch and its tab preview visible. Recalculate on resize and keep the panel within the viewport.

Use the Pedalboard mini swatches for *Previous* and *New* alongside the hex field. Keep *Cancel* and *OK* together in the heading. Preview the draft on the target sample, restore the original on *Cancel* or Escape, and return focus to the swatch. Keep the system picker available through *More Colors…*.

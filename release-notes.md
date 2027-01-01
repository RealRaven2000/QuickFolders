## QuickFolders 6.20.1 – Maintenance update

- QuickFolders is now compatible with Thunderbird 164.
- We modernized the *Tab Properties* popup by converting it to HTML. The popup stays linked to the tab you opened it from, so you can switch tabs and still save changes to the original tab. #738
- Updated the icons for commands in folder popup menus. #737
- Fixed a regression introduced in QuickFolders 6.20 that prevented *Search Messages* from opening in Thunderbird versions before 160. Thunderbird 160 changed the dialog filename from `SearchDialog.xhtml` to `searchDialog.xhtml`. QuickFolders now passes the running Thunderbird version to the version check so it opens the correct file. #724

## QuickFolders 6.20

**QuickFolders 6.20 fixes regressions caused by recent Thunderbird changes.** Its main focus is restoring the layout of the QuickFolders Settings tab in Thunderbird 162 and 163. This update improves responsiveness for smaller screens and adds new search options and interactive help to *Find related mails*.

- QuickFolders is now compatible with Thunderbird 163. In Thunderbird 162, Gecko tightened its allowlist for built-in UI resources. This blocked Settings from loading shared `chrome://` stylesheets such as `in-content/common.css` and `preferences.css`. QuickFolders now supplies its own theme-aware styles for fonts, controls, buttons, and spacing. Narrow windows use smaller text and tighter controls, and the license key box resizes in both directions with its action buttons aligned to its edge. The toolbar preview can be hidden from the Settings tab to free up space. #734
- Fixed the menu command **Download Folder** for IMAP folders. The menu item previously had no command handler. It now asks Thunderbird to download missing message bodies for offline use in the folder whose menu you opened. #729
- When you create a folder with quickMove and add it as a QuickFolders tab, you can choose the tab's category. You can also keep your current category selected. #731
- quickMove now shows one **Create subfolder** suggestion per destination when both a QuickFolders tab and its underlying folder match. The suggestion keeps the QuickFolders icon. #731

### Improvements: *Find related mails*

- Added interactive help that explains how a pattern extracts a search term from the selected message and passes it to Thunderbird's Quick Filter. Hover over a help item or a linked form label, or reach it with the keyboard, to highlight both. The help shows the toolbar icon and includes tips on testing regular expressions and choosing capture groups. #732
- The global **Remove punctuation and symbols from extracted search terms** option replaces punctuation and symbols in the selected regex capture with spaces before passing it to Thunderbird's Quick Filter. For example, `Kent Kent (Mary)` becomes `Kent Kent Mary`. Enable **Preserve punctuation in capture groups** in an individual pattern to keep literal punctuation escaped in the selected capture, such as the brackets in `[Honeybadgers]`. The checkbox saves as soon as you change it and applies immediately if the pattern is active in the toolbar. #733
- **Preserve manually edited Quick Filter text** is enabled by default. If you edit the Quick Filter text, clear it before starting another related-mail search. Turn the option off under **Find related mails → Global options** to let a new related-mail search replace your edits.

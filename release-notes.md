Thunderbird 162.0 broke all message drops onto QuickFolders tabs. The regression went undetected in 162.0b4 and was reported by an early adopter of the 162.0 release. QuickFolders 6.19.1 restores message drag-and-drop. #728

Read the full [version history](https://quickfolders.org/version.html#6.19.1).

**Maintenance release 6.19.1**

- Compatibility with Tb 163 (To do: fix layout regressions caused by missing system styles in Tb162)
- Fixed dragging messages onto QuickFolders tabs in Thunderbird 162. The message move could fail when `msgWindow` was unavailable; Thunderbird 162 also changed the copy service to take an `isUserAction` flag instead of a message window. QuickFolders now supplies the appropriate argument for each Thunderbird version and passes the window when retrieving a drag session. #728

**Release 6.19**

- Replaced the legacy registration dialog with a new HTML license tab. #723
- Fixed the Search Messages folder command opening an empty window in Thunderbird 160. #724
- Fixed Current Folder Toolbar visibility controls: the main-menu command now toggles show/hide, and the Advanced setting clearly controls startup visibility while applying changes immediately. #722
- Removed outdated Thunderbird-logo based images to address branding requirements.

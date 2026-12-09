Important for Release channel users (**154 and later**): With Thunderbird's new 2-week release cycle, there is an elevated risk of unexpected breakages like #690. While I regularly test QuickFolders against daily builds, timely fixes depend on **early reporting** from Release users. Please follow the <a href='https://github.com/RealRaven2000/QuickFolders/issues'>issue tracker</a> and report any regressions promptly to help maintain compatibility.

Additional regressions are expected within the Thunderbird release branch and will be addressed as they occur. Users who rely on advanced or experimental functionality may prefer the ESR channel for a more stable environment with fewer platform changes.

Read the full [version history](https://quickfolders.org/version.html#6.19).

**Maintenance release 6.19.1**

- Fixed dragging messages onto QuickFolders tabs in Thunderbird 162. The message move could fail when `msgWindow` was unavailable; Thunderbird 162 also changed the copy service to take an `isUserAction` flag instead of a message window. QuickFolders now supplies the appropriate argument for each Thunderbird version and passes the window when retrieving a drag session. #728

**Release 6.19**

- Compatibility with Tb 162 (To do: fix layout regressions caused by missing system styles in Tb162)
- Replaced the legacy registration dialog with a new HTML license tab. #723
- Fixed the Search Messages folder command opening an empty window in Thunderbird 160. #724
- Fixed Current Folder Toolbar visibility controls: the main-menu command now toggles show/hide, and the Advanced setting clearly controls startup visibility while applying changes immediately. #722
- Removed outdated Thunderbird-logo based images to address branding requirements.

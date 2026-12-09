Thunderbird 162.0 Release changed the copy service to use a boolean `isUserAction` flag instead of a `messageWindow` argument. QuickFolders still tried to access `msgWindow`, which is unavailable and throws an exception that fails message moves. The fix supplies the appropriate argument for Thunderbird 162 while retaining the previous behavior for older versions.

This affected moves to QuickFolders tabs and could also affect subfolder-menu drops, quickMove and drag-to-new-folder. An initial tab-drop test with the fix passed.

The regression was reproduced in 162.0 Release after our successful test on the last 162 beta, 162.0b4. The beta channel moves on to 163.0b1 when 162 is released, leaving no further 162 beta update to warn us about a release-only regression.

Test version:

[QuickFolders-mx-6.19.1pre5.zip](https://github.com/user-attachments/files/36092912/QuickFolders-mx-6.19.1pre5.zip)

Please test moving messages to tabs and subfolders, and using quickMove, and report your results here.

---

To install version above download zip file and drag the file into Thunderbird Add-ons Manager (do not extract contents, it won't install like that)

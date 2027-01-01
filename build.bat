REM  create a new build for QuickFolders
set "quickFoldersVersion=6.20.1"
for /f "tokens=1,2 delims=." %%A in ("%quickFoldersVersion%") do (
  set "quickFoldersArchive=..\..\..\Release\_Test Versions\%%A.%%B"
)
set /P quickFoldersRev=<revision.txt
set /a oldRev=%quickFoldersRev%
set /a quickFoldersRev+=1
REM replace previous rev with new
powershell -Command "(gc -en UTF8 manifest.json) -replace 'pre%oldRev%', 'pre%quickFoldersRev%' | Out-File manifest.json  -encoding utf8"
"C:\Program Files\7-Zip\7z" a -xr!.svn QuickFoldersWeb.zip manifest.json _locales scripts chrome html popup license.txt privacy-policy.md *.js *.html
echo %quickFoldersRev% > revision.txt
if exist "%quickFoldersArchive%\" if exist QuickFolders*.xpi move QuickFolders*.xpi "%quickFoldersArchive%\"
powershell -Command "Start-Sleep -m 150"
rename QuickFoldersWeb.zip QuickFolders-mx-%quickFoldersVersion%pre%quickFoldersRev%.xpi

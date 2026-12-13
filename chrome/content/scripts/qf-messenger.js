/*
  globals
    WL,
*/
var { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");

Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders.js", window, "UTF-8");
window.QuickFolders.WL = WL; // this will be used wherever Add-on version is needed.
Services.scriptloader.loadSubScript(
  "chrome://quickfolders/content/quickfolders-util.js",
  window,
  "UTF-8"
);
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-storage.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-preferences.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-themes.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-filterWorker.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-interface.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-quickMove.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickmove-settings.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-bookmarks.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-model.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-folderTree.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-folder-category.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/qf-styles.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/quickfolders-tablistener.js", window, "UTF-8");
Services.scriptloader.loadSubScript("chrome://quickfolders/content/qf-scrollmenus.js", window, "UTF-8");

var mylisteners = {};
var toggleIcon, removeIcon, addCurrentFolderToQF;

// eslint-disable-next-line no-unused-vars
async function onLoad(activatedWhileWindowOpen) {
  const logDebug = window.QuickFolders.Util.logDebug.bind(window.QuickFolders.Util);
  logDebug(
    `============INJECT==========\nqf-messenger.js onLoad(${activatedWhileWindowOpen})`
  );
  // eslint-disable-next-line no-unused-vars
  let layout = WL.injectCSS("chrome://quickfolders/content/quickfolders-layout.css?v=2");
  // layout.setAttribute("title", "QuickFolderStyles");
  // eslint-disable-next-line no-unused-vars
  let layout2 = WL.injectCSS("chrome://quickfolders/content/quickfolders-tools.css");
  WL.injectCSS("chrome://quickfolders/content/skin/quickfolders-quickMove.css");

  // version specific:
  WL.injectCSS("chrome://quickfolders-skins/content/qf-current.css");

  WL.injectCSS("chrome://quickfolders/content/quickfolders-thunderbird.css");
  WL.injectCSS("chrome://quickfolders/content/skin/quickfolders-widgets.css");
  WL.injectCSS("chrome://quickfolders/content/quickfolders-filters.css");
  WL.injectCSS("chrome://quickfolders/content/quickfolders-mods.css");

  logDebug("Adding QuickFolders toolbar ...");
  WL.injectElements(`
  <toolbox id="navigation-toolbox">
    <vbox id="titlebar">
      <toolbar
        id="QuickFolders-Toolbar"
        accesskey=""
        style="display: flex !important;"
        toolbarname="QuickFolders Toolbar"
        class="toolbar-primary contentTabToolbar quickFoldersToolbar"
        dragdroparea="QuickFolders-FoldersBox"
        customizable="false"
        context="QuickFolders-ToolbarPopup"
        aria-orientation="horizontal">
        <div id="QuickFolders-toolPanel" align="center" style="display: inline-flex; align-items: stretch !important;">
          <vbox id="QuickFolders-LabelBox" flex="0">
            <toolbarbutton id="QuickFolders-title-label" 
              label="__MSG_qf.label.quickfolders__" 
              tabindex="0"/>
            <span id="QuickFolders-PreviewToolbar" visible="false" collapsed="true" hidden="true" tabindex="-1">
              <html:button id="QuickFolders-HidePreview" class="quickFolders-preview-toggle"
                type="button" aria-controls="QuickFolders-Toolbar" aria-expanded="true">
                __MSG_preview.hide__
              </html:button>
            </span>
          </vbox>
        </div>
        
        <popupset id="QuickFolders-QuickMovePopupSet">
          <menupopup id="QuickFolders-quickMoveMenu">
            <menuitem id="QuickFolders-quickMove-suspend"
              label="__MSG_quickfolders.quickMove.menu.suspend__"
              type="checkbox"
              />
            <menuitem id="QuickFolders-quickMove-cancel"
              label="__MSG_quickfolders.quickMove.menu.cancel__"
              collapsed="true" hidden="true"
              />
            <menuitem id="QuickFolders-quickMove-showSearch"
              label="__MSG_quickfolders.quickMove.menu.showSearch__"
              />
            <menuitem id="QuickFolders-quickMove-hideSearch"
              label="__MSG_quickfolders.quickMove.menu.hideSearch__"
              collapsed="true" hidden="true"
              />
          </menupopup>
        </popupset>	
        
        <popupset id="QuickFolders-ReadingListPopupSet">
          <menupopup id="QuickFolders-readingListMenu" class="widerMenu">
            <menuitem id="QuickFolders-readingList-reset"
              label="__MSG_quickfolders.readingList.clear__"
              class="cmd"
              collapsed="true" hidden="true"
              />
            <menuitem id="QuickFolders-readingList-add"
              label="__MSG_quickfolders.readingList.addCurrent__"
              class="cmd"
              />
          </menupopup>
        </popupset>	
        
        <popupset id="QuickFolders-MainPopupSet">
          <menupopup id="QuickFolders-ToolbarPopup">
            <menu class="menu-iconic dbgMenu"  
              collapsed="true" hidden="true"
              id="QuickFolders-debug" 
              label="Debug"
              >
              <menupopup class="dbgMenu">

                <menuitem id="QuickFolders-ToolbarPopup-registration-test"
                  label="New registration tab"
                  />

                <menuitem id="QuickFolders-ToolbarPopup-dbga"
                  label="QF News Message"
                  class="menuitem-iconic"
                  />
              
                <menuitem id="QuickFolders-ToolbarPopup-dbg0"
                  label="Lift up Navigation bar"
                  class="menuitem-iconic"
                  />

                <menuitem id="QuickFolders-ToolbarPopup-dbg1"
                  label="Set News flag"
                  class="menuitem-iconic"
                  />                                      

                <menuitem id="QuickFolders-ToolbarPopup-dbg2"
                  label="Show Installation Popup"
                  class="cmd menuitem-iconic"
                  />                  

                <menuitem id="QuickFolders-ToolbarPopup-dbg3"
                  label="Copy current folder info!"
                  class="menuitem-iconic"
                  />

                <menuitem id="QuickFolders-ToolbarPopup-dbg4"
                  label="Test Tree only Icons"
                  class="menuitem-iconic"
                  />
                                      
                <menuitem id="QuickFolders-ToolbarPopup-dbg5"
                  label="Load FolderTree Dictionary"
                  class="menuitem-iconic"
                  />

                <menuitem id="QuickFolders-ToolbarPopup-dbg6"
                  label="Force Tree Refresh"
                  class="menuitem-iconic"
                  />
                    
                <menuitem id="QuickFolders-ToolbarPopup-dbg7"
                  label="Foldertree.init()"
                  class="menuitem-iconic"
                  />
                                  
                <menuitem id="QuickFolders-ToolbarPopup-dbg8"
                  label="Platform info - aboutHost()"
                  class="menuitem-iconic"
                  />

                <menuitem id="QuickFolders-ToolbarPopup-dbg9"
                  label="Load Platform CSS"
                  class="menuitem-iconic"
                  />

                <menuitem id="QuickFolders-ToolbarPopup-dbgA"
                  label="Focus thread pane."
                  class="menuitem-iconic"
                  />
                  
                                    
              </menupopup>
            </menu>
            <menuitem id="QuickFolders-ToolbarPopup-find"
              label="__MSG_qf.menuitem.quickfolders.find__"
              accesskey="__MSG_qf.menuitem.quickfolders.findAccess__"
              class="cmd menuitem-iconic"
              tagName="qfFindFolder"
              collapsed="true" hidden="true"
              />
            <menuitem id="QuickFolders-ToolbarPopup-hideRenew"
              label="__MSG_qf.premium.renew.hide__"
              class="cmd menuitem-iconic"
              tagName="qfHideRenewal"
              hidden="true"
              />
            <menuitem id="QuickFolders-ToolbarPopup-checkLicense"
              label="__MSG_qf.menuitem.quickfolders.checkLicense__"
              class="cmd menuitem-iconic"
              tagName="qfCheckLicense"
              collapsed="true" hidden="true"
              />
            <menuitem id="QuickFolders-ToolbarPopup-options"
              label="__MSG_qf.menuitem.quickfolders.options__"
              accesskey="__MSG_qf.menuitem.quickfolders.optionsAccess__"
              class="cmd menuitem-iconic"
              tagName="qfOptions"
              />
            <menuitem id="QuickFolders-ToolbarPopup-splash"
              label="__MSG_qf.menuitem.quickfolders.splash__"
              class="cmd menuitem-iconic"
              tagName="qfSplash"
              />
                      
            <menuitem id="QuickFolders-ToolbarPopup-filterMode"
              label="__MSG_qf.menuitem.quickfolders.filters__"
              accesskey="__MSG_qf.menuitem.quickfolders.filtersAccess__"
              class="cmd menuitem-iconic"
              tagName="qfFilter"
              />
            <menuitem id="QuickFolders-ToolbarPopup-paintBucket"
              label="__MSG_qf.menuitem.quickfolders.togglePaintMode__"
              accesskey="__MSG_qf.menuitem.quickfolders.togglePaintModeAccess__"
              class="cmd menuitem-iconic"
              tagName="qfPaintBucket"
              context="QuickFolders-Palette"
              />
            <menuitem id="QuickFolders-ToolbarPopup-changeOrder"
              label="__MSG_qf.menuitem.quickfolders.changeOrder__"
              accesskey="__MSG_qf.menuitem.quickfolders.changeOrderAccess__"
              class="cmd menuitem-iconic"
              tagName="qfOrder"
              />
            <menuitem id="QuickFolders-ToolbarPopup-support"
              label="__MSG_qf.menuitem.quickfolders.support__"
              accesskey="__MSG_qf.menuitem.quickfolders.supportAccess__"
              class="cmd menuitem-iconic"
              tagName="qfSupport"
              />
            <menuitem id="QuickFolders-ToolbarPopup-help"
              label="__MSG_qf.menuitem.quickfolders.help__"
              accesskey="__MSG_qf.menuitem.quickfolders.helpAccess__"
              class="cmd menuitem-iconic"
              tagName="qfHelp"
              />
            <menuseparator />
            <menuitem id="QuickFolders-ToolbarPopup-refresh"
              label="__MSG_qf.menuitem.quickfolders.repairTabs__"
              accesskey="__MSG_qf.menuitem.quickfolders.repairTabsAccess__"
              class="cmd menuitem-iconic"
              tagName="qfRebuild"
              />
            <menuitem id="QuickFolders-ToolbarPopup-repair"
              label="__MSG_qf.menuitem.quickfolders.repairTreeIcons__"
              class="cmd menuitem-iconic"
              tagName="qfRepairTreeIcons"
              />
            <menuitem id="QuickFolders-ToolbarPopup-tidy"
              label="__MSG_qf.menuitem.quickfolders.deleteDeadTabs__"
              accesskey="__MSG_qf.menuitem.quickfolders.deleteDeadTabsAccess__"
              class="cmd menuitem-iconic"
              tagName="qfTidyTabs"
              />
            <menuseparator />
            <menuitem id="QuickFolders-ToolbarPopup-displayPreviewToolbar"
              label="__MSG_qf.menuitem.quickfolders.displayPreviewToolbar__"
              accesskey="__MSG_qf.menuitem.quickfolders.displayPreviewToolbarAccessKey__"
              class="cmd menuitem-iconic"
              tagName="qfPreviewToolbar" 
              />
            <menuitem id="QuickFolders-ToolbarPopup-hidePreviewToolbar"
              label="__MSG_qf.menuitem.quickfolders.hidePreviewToolbar__"
              tagName="qfHidePreviewToolbar"
              class="cmd menuitem-iconic"
              hidden="true"
              />
            <menuitem id="QuickFolders-ToolbarPopup-register"
              label="__MSG_qf.menuitem.quickfolders.register__"
              class="cmd menuitem-iconic free"
              tagName="qfRegister"
              />
          </menupopup>
        </popupset>


        <vbox id="QuickFolders-Folders-Pane"  flex="1">
          <box id="QuickFolders-FoldersBox" flex="1" class="folderBarContainer"      
            role="list">
            <div class="QuickFolders-Empty-Toolbar-Label" crop="end">Initialising QuickFolders…</div>
          </box>
        </vbox>
      </toolbar>
      <html:button id="QuickFolders-ShowPreview" class="quickFolders-preview-toggle"
        type="button" hidden="true" aria-controls="QuickFolders-Toolbar" aria-expanded="false">
        __MSG_preview.show__
      </html:button>
    </vbox>
  </toolbox>
  `);

  document.getElementById("QuickFolders-HidePreview").addEventListener("click", (event) => {
    event.stopPropagation();
    window.QuickFolders.Interface.setSettingsPreviewHidden(true);
  });
  document.getElementById("QuickFolders-ShowPreview").addEventListener("click", (event) => {
    event.stopPropagation();
    window.QuickFolders.Interface.setSettingsPreviewHidden(false);
  });

  // The static toolbar is safe to show while storage starts. Do not inject or
  // initialize any functional UI until both preference caches are available.
  const cacheResult = await window.QuickFolders.Preferences.cache.awaitReady;
  const backgroundResult = await window.QuickFolders.Util.notifyTools.notifyBackground({
    func: "getStorageStartupStatus",
  });
  if (!cacheResult?.ok || !backgroundResult?.ok) {
    const startupLabel = document.querySelector("div.QuickFolders-Empty-Toolbar-Label");
    if (startupLabel) {
      startupLabel.textContent =
        backgroundResult?.toolbarLabel ||
        "QuickFolders storage failed to initialize. Check the Error Console (Ctrl+Shift+J).";
    }
    return;
  }

  //-----------------------------
  // search panel & mini toolbar in QF toolbar
  logDebug("Adding QuickFolders Search Panel ...");
  WL.injectElements(`
    
<div id="QuickFolders-toolPanel">
  <vbox id="QuickFolders-Tools-Pane" insertafter="QuickFolders-LabelBox">
    <hbox id="QuickFolders-Category-Box">
      <menulist id="QuickFolders-Category-Selection" 
        sizetopopup="none" 
        collapsed="true" hidden="true"
        tabindex="0">
        <menupopup>
            <!-- filled dynamically from JS -->
        </menupopup>
      </menulist>
      <hbox id="QuickFolders-oneButtonPanel">
        <toolbarbutton id="QuickFolders-mainPopupBtn"
          class="popupButton"
          tooltiptext="__MSG_qf.tooltip.mainOptions__"
          context="QuickFolders-ToolbarPopup"
          />
        <toolbarbutton id="QuickFolders-filterActive"
          tooltiptext="__MSG_qf.tooltip.filters__"
          collapsed="true" hidden="true"
          />
        <toolbarbutton id="QuickFolders-paintBucketActive"
          label="ABC"
          tooltiptext="__MSG_qf.tooltip.paintCanActive__"
          context="QuickFolders-PalettePopup" 
          collapsed="true" hidden="true"
          />
        <toolbarbutton id="QuickFolders-readingList"
          class="popupButton"
          tabindex="0"
          tooltiptext="__MSG_quickfolders.readingList.tooltip__"
          label=""
          context="QuickFolders-readingListMenu"
          collapsed="true" hidden="true"/>
        <toolbarbutton id="QuickFolders-quickMove"
          class="popupButton"
          tooltiptext="__MSG_qf.tooltip.quickMove__"
          label=""
          context="QuickFolders-quickMoveMenu"
          tabindex="0"
          />
        <toolbarbutton id="QuickFolders-FindFolder-Help"
          class="popupButton"
          label=""
          tooltiptext="__MSG_quickfolders.findFolder.help__"
          collapsed="true" hidden="true"
          tabindex="0"
          />
       </hbox>
       
      <popupset id="QuickFolders-Palette" >
        <menupopup id="QuickFolders-PalettePopup" 
          class="QuickFolders-folder-popup">
        </menupopup>
        <menupopup id="QuickFolders-FindPopup" 
          class="menu-iconic widerMenu" 
          position="after_start"
          ignorekeys="false">
        </menupopup>
      </popupset>       
    </hbox>
  </vbox>
</div>
  `);

  // The static toolbar remains available for startup diagnostics. Wait for
  // completed license validation before attaching handlers or populating tabs.
  try {
    await window.QuickFolders.Util.init();
  } catch (error) {
    window.QuickFolders.Util.logException("Main window startup failed [Util.init()]", error);
    const startupLabel = document.querySelector("div.QuickFolders-Empty-Toolbar-Label");
    if (startupLabel) {
      startupLabel.textContent =
        "QuickFolders startup failed. Check the Error Console (Ctrl+Shift+J).";
    }
    return;
  }
  if (window.closed || WL.context.unloaded) {
    return;
  }

  // remove category to force selection when loading new version
  // [issue 279]
  window.QuickFolders.Interface.currentActiveCategories = window.QuickFolders.FolderCategory.INIT;

  const tbVer = window.QuickFolders.Util.ApplicationVersion;
  const isPatchMenuIcons = window.QuickFolders.Util.versionGreaterOrEqual(tbVer, "143");
  if (isPatchMenuIcons) {
    const popup1 = document.getElementById("QuickFolders-quickMoveMenu");
    window.QuickFolders.Interface.attachPopupListener(popup1);
    const popup2 = document.getElementById("QuickFolders-readingListMenu");
    window.QuickFolders.Interface.attachPopupListener(popup2);
    const popup3 = document.getElementById("QuickFolders-ToolbarPopup");
    window.QuickFolders.Interface.attachPopupListener(popup3);
  }

  const myToolbar = document.getElementById("QuickFolders-Toolbar");
  if (myToolbar) {
    const QF = window.QuickFolders;
    // inject brighttext if necessary
    // for some reason this is not generated automatically
    // which leads to badly matching icons in the toolbar...
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      myToolbar.setAttribute("brighttext", true);
    }

    // [issue 596] add quickMove search box
    // const _targetMarkup = `<input
    //   id="QuickFolders-FindFolder"
    //   class="searchBox input-sizer"
    //   type="search"
    //   collapsed="true"
    //   hidden="true"
    //   placeholder="__MSG_quickfolders.findFolder.placeHolder__"
    //   tabindex="0"
    // />`;

    // Create HTML namespaces
    const htmlNS = "http://www.w3.org/1999/xhtml";
    const svgNS = "http://www.w3.org/2000/svg";

    // [issue 624] add 🔎 and ✕ only up to 141.*
    const isAddSearchElements = QF.Util.versionGreaterOrEqual("142", QF.Util.Appversion);
    // Create wrapper
    const wrapper = document.createElementNS(htmlNS, "span");
    wrapper.id = "QuickFolders-FindFolder-wrapper";
    // quickfix 2 styles that will be wrong due to cached styles
    // (everything will look much better after Tb restarts)
    wrapper.style.display = "inline-flex";
    wrapper.style.alignItems = "center";

    // Create SVG magnifier icon
    const icon = isAddSearchElements ? document.createElementNS(svgNS, "svg") : null;
    const clearBtn = isAddSearchElements ? document.createElement("button") : null;

    if (isAddSearchElements) {
      icon.id = "QuickFolders-FindFolder-icon";
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("width", "16");
      icon.setAttribute("height", "16");
      icon.setAttribute("fill", "currentColor"); // will follow text color
      icon.setAttribute("hidden", "true");
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute(
        "d",
        "M10 2a8 8 0 105.293 14.707l4.707 4.707 1.414-1.414-4.707-4.707A8 8 0 0010 2zm0 2a6 6 0 110 12 6 6 0 010-12z"
      );
      icon.appendChild(path);
      // Create clear button
      clearBtn.id = "QuickFolders-FindFolder-clear";
      clearBtn.className = "clear-button";
      clearBtn.type = "button";
      clearBtn.hidden = true;
      clearBtn.textContent = "✕";
    }

    const findBox = document.createElementNS(htmlNS, "input");
    findBox.id = "QuickFolders-FindFolder";
    findBox.type = "search";
    findBox.style.display = "none";
    findBox.placeholder = QF.Util.getBundleString("quickfolders.findFolder.placeHolder");
    findBox.classList.add("searchBox", "input-sizer");
    findBox.tabIndex = 0;

    // Assemble wrapper
    if (isAddSearchElements) {
      wrapper.appendChild(icon);
    }
    wrapper.appendChild(findBox);
    if (isAddSearchElements) {
      wrapper.appendChild(clearBtn);
      // Update clear button visibility based on input content
      function updateClearVisibility() {
        clearBtn.hidden = !findBox.value || findBox.value.length === 0;
      }

      findBox.addEventListener("input", () => {
        // only visible with contents
        clearBtn.hidden = !findBox.value;
      });
      clearBtn.addEventListener("click", (e) => {
        e.preventDefault(); // Prevent default button behavior
        e.stopPropagation(); // Prevent event from bubbling
        findBox.value = ""; // Clear the input
        // new Event throws in this context?
        // findBox.dispatchEvent(new Event("input"));
        findBox.focus(); // Keep focus in the input
        updateClearVisibility();
      });
    }

    const panel = document.getElementById("QuickFolders-oneButtonPanel");
    if (panel) {
      const refNode = document.getElementById("QuickFolders-FindFolder-Help");
      if (refNode) {
        panel.insertBefore(wrapper, refNode);
      } else {
        panel.appendChild(wrapper);
      }
    }

    // toolbar event handlers
    myToolbar.querySelector("#QuickFolders-title-label").addEventListener("command", (e) => {
      QF.Interface.clickTitleLabel(e.target);
    });
    myToolbar.addEventListener("dragover", (e) => QF.toolbarDragObserver.dragOver(e));
    myToolbar.addEventListener("drop", (e) => QF.toolbarDragObserver.drop(e));

    const mainMenuHandlers = {
      // A. popupset#QuickFolders-QuickMovePopupSet
      "QuickFolders-quickMove-suspend": (event) => QF.quickMove.toggleSuspendMove(event.target),
      "QuickFolders-quickMove-cancel": () => QF.quickMove.cancel(),
      "QuickFolders-quickMove-showSearch": () => QF.quickMove.showSearch(),
      "QuickFolders-quickMove-hideSearch": () => QF.quickMove.hideSearch(),

      // B. popupset#QuickFolders-ReadingListPopupSet
      "QuickFolders-readingList-reset": () => QF.bookmarks.resetList(true),
      "QuickFolders-readingList-add": () => QF.bookmarks.addCurrent(),

      // C. popupset#QuickFolders-MainPopupSet
      // C1. menupopup#QuickFolders-ToolbarPopup
      // C1x: menupopup#dbgMenu
      "QuickFolders-ToolbarPopup-registration-test": () =>
        QF.Util.notifyTools.notifyBackground({ func: "openRegistrationTab" }),
      "QuickFolders-ToolbarPopup-dbga": () => {
        QF.Util.notifyTools.notifyBackground({
          func: "showNewsMessage",
          mode: "news",
          // msg:  "This is a test message for QuickFolders ESR 140.",
          addonfeatures: "RefFeature",
          features: ["ok", "licensing", "featurecomp"],
        });
      },
      "QuickFolders-ToolbarPopup-dbg0": () =>
        QF.Interface.liftNavigationbar(
          window.gTabmail.currentTabInfo.chromeBrowser.contentDocument
        ),
      "QuickFolders-ToolbarPopup-dbg1": async () => {
        await QF.Preferences.setBoolPref("hasNews", true);
        QF.Util.notifyTools.notifyBackground({ func: "updateQuickFoldersLabel" });
      },
      "QuickFolders-ToolbarPopup-dbg2": () => QF.Interface.viewInstalled(),
      "QuickFolders-ToolbarPopup-dbg3": () => QF.Interface.copyCurrentFolderInfo(),
      "QuickFolders-ToolbarPopup-dbg4": () => QF.Interface.testTreeIcons(),
      "QuickFolders-ToolbarPopup-dbg5": () =>
        QF.FolderTree.loadDictionary.call(QF.FolderTree, QF.Util.document3pane),
      "QuickFolders-ToolbarPopup-dbg6": () => QF.FolderTree.refreshTree.call(QF.FolderTree),
      "QuickFolders-ToolbarPopup-dbg7": () => QF.FolderTree.init.call(QF.FolderTree),
      "QuickFolders-ToolbarPopup-dbg8": () => QF.Util.aboutHost(),
      "QuickFolders-ToolbarPopup-dbg9": () => QF.Util.loadPlatformStylesheet(),
      "QuickFolders-ToolbarPopup-dbgA": () => QF.Interface.setFocusThreadPane(),

      // main popup items:
      "QuickFolders-ToolbarPopup-find": () => QF.Interface.findFolder(true, "quickJump"),
      "QuickFolders-ToolbarPopup-hideRenew": () => {
        QF.Interface.hideRenewLabel = true;
        QF.Interface.updateQuickFoldersLabel();
      },
      "QuickFolders-ToolbarPopup-checkLicense": () => QF.Interface.viewLicense(),
      "QuickFolders-ToolbarPopup-options": () => QF.Interface.viewOptions(-1),
      "QuickFolders-ToolbarPopup-splash": () => QF.Interface.viewSplash(),
      "QuickFolders-ToolbarPopup-filterMode": () =>
        QF.Interface.toggle_FilterMode(!QF.FilterWorker.AssistantActive),
      "QuickFolders-ToolbarPopup-paintBucket": () => QF.Interface.togglePaintMode("toggle"),
      "QuickFolders-ToolbarPopup-changeOrder": () => QF.Interface.viewChangeOrder(),
      "QuickFolders-ToolbarPopup-support": () => QF.Interface.viewSupport(),
      "QuickFolders-ToolbarPopup-help": () => QF.Interface.viewHelp(),
      "QuickFolders-ToolbarPopup-refresh": () =>
        QF.Util.notifyTools.notifyBackground({
          func: "updateMainWindow",
          minimal: false,
        }),
      "QuickFolders-ToolbarPopup-repair": () => QF.Interface.repairTreeIcons(),
      "QuickFolders-ToolbarPopup-tidy": () => QF.Interface.tidyDeadFolders(),
      "QuickFolders-ToolbarPopup-displayPreviewToolbar": () =>
        QF.Interface.displayNavigationToolbar({ display: true }),
      "QuickFolders-ToolbarPopup-hidePreviewToolbar": () =>
        QF.Interface.displayNavigationToolbar({ display: false }),
      "QuickFolders-ToolbarPopup-register": () =>
        QF.Util.notifyTools.notifyBackground({ func: "openRegistrationTab", feature: "mainPopup" }),
    };

    // D. #QuickFolders-oneButtonPanel
    const oneButtonHandlers = {
      "QuickFolders-mainPopupBtn": (e) =>
        QF.Interface.showPopup(e.target, "QuickFolders-ToolbarPopup", e),
      "QuickFolders-filterActive": () => QF.Interface.toggle_FilterMode(false),
      "QuickFolders-paintBucketActive": (e) => QF.Interface.showPalette(e.target),
      "QuickFolders-readingList": (e) => QF.Interface.readingListClick(e, e.target),
      "QuickFolders-quickMove": (e) => QF.Interface.quickMoveButtonClick(e, e.target),
      "QuickFolders-FindFolder": (e) => QF.Interface.findFolderKeyDown(e),
      "QuickFolders-FindFolder-Help": (e) => QF.Interface.quickMoveHelp(e.target),
      "QuickFolders-Category-Selection": (e) =>
        QF.Interface.selectCategory(e.target.value, false, e.target, e),
      "QuickFolders-PalettePopup": (e) => QF.Interface.clickHandler(e, e.target),
      "QuickFolders-FindPopup": (e) => QF.Interface.selectFound(e.target, e),
    };

    const eventExceptions = {
      "QuickFolders-FindFolder": "keydown",
    };

    for (const [id, handler] of Object.entries({ ...mainMenuHandlers, ...oneButtonHandlers })) {
      const element = document.getElementById(id);
      if (!element) {
        continue;
      }
      const eventType = eventExceptions[id] || "command"; // Default to "command"
      element.addEventListener(eventType, (e) => {
        e.stopPropagation(); // Prevent bubbling
        handler(e);
      });
    }

    /// D+D
    // Get the elements
    const readingListButton = document.getElementById("QuickFolders-readingList");
    const quickMoveButton = document.getElementById("QuickFolders-quickMove");

    // Define the event handler functions
    const dragEnterHandler = (event) => QF.buttonDragObserver.dragEnter(event);
    const dragOverHandler = (event) => QF.buttonDragObserver.dragOver(event);
    const dropHandler = (event) => QF.buttonDragObserver.drop(event);
    const dragLeaveHandler = (event) => QF.buttonDragObserver.dragLeave(event);

    // Attach the event listeners to the buttons
    readingListButton.addEventListener("dragenter", dragEnterHandler);
    readingListButton.addEventListener("dragover", dragOverHandler);
    readingListButton.addEventListener("drop", dropHandler);
    readingListButton.addEventListener("dragleave", dragLeaveHandler);

    quickMoveButton.addEventListener("dragenter", dragEnterHandler);
    quickMoveButton.addEventListener("dragover", dragOverHandler);
    quickMoveButton.addEventListener("drop", dropHandler);
    quickMoveButton.addEventListener("dragleave", dragLeaveHandler);

    const qfCatBox = document.getElementById("QuickFolders-Category-Box");
    qfCatBox.addEventListener("dragenter", dragEnterHandler);
    qfCatBox.addEventListener("command", (e) => {
      if (e.target != qfCatBox) {
        return;
      } // event bubbled!
      QF.Interface.selectCategory(e.target.value, false, e.target, e);
    });

    // special events!
    const findPopup = document.getElementById("QuickFolders-FindPopup");
    findPopup.addEventListener("keypress", (e) => QF.Interface.foundInput(e.target, e));
    findPopup.addEventListener("blur", (e) => QF.Interface.findPopupBlur(e.target, e));
  }

  const themeHandler = {
    handleEvent(event) {
      window.QuickFolders.Interface.patchToolbarTheme(event, {
        win: window,
        doc: document,
        toolbarId: "QuickFolders-Toolbar",
      });
    },
  };
  window.addEventListener("activate", themeHandler);
  window.addEventListener("windowlwthemeupdate", themeHandler);
  window.addEventListener("toolbarvisibilitychange", themeHandler);
  window.QuickFolders.themeHandler = themeHandler;

  /* Bridge the gap for theme changes (e.g., system or custom themes) that
    // don't trigger windowlwthemeupdate.
    Services.obs.addObserver(() => {
      const event = { type: "lightweightthemechange" };
      window.QuickFolders.themeHandler.handleEvent(event);
    }, "lightweight-theme-changed");
    */

  // [issue 534] leave search box open: allow dragging more maisls for quickMove
  const qm = myToolbar.querySelector("#QuickFolders-FindFolder");
  if (qm) {
    qm.addEventListener("dragenter", (e) => {
      return window.QuickFolders.buttonDragObserver.dragEnter(e);
    });
    qm.addEventListener("drop", (e) => {
      return window.QuickFolders.buttonDragObserver.drop(e);
    });
    qm.addEventListener("dragleave", (e) => {
      return window.QuickFolders.buttonDragObserver.dragLeave(e);
    });
  }

  // window.QuickFolders.initDocAndWindow(window);
  // [issue 378]
  /*
  let searchbox = document.getElementById("QuickFolders-FindFolder");
  if (searchbox) {
    // these child nodes are in #shadow-root!
    let searchInput = searchbox.querySelector("input");
    if (searchInput) {
      searchInput.addEventListener("input", searchbox.dataset.value = searchInput.value);
    }
  }
  */

  // add listeners
  window.QuickFolders.Util.logDebug("Adding Folder Listener...");
  MailServices.mailSession.AddFolderListener(
    window.QuickFolders.FolderListener,
    Components.interfaces.nsIFolderListener.all
  );

  // call on background page to implement folder pane listener
  window.QuickFolders.Util.notifyTools.notifyBackground({ func: "addFolderPaneMenu" });

  // Thunderbird 115
  // iterate all mail tabs!
  window.gTabmail.tabInfo
    .filter((t) => t.mode.name == "mail3PaneTab")
    .forEach((tabInfo) => {
      const QuickFolders = window.QuickFolders;
      // const callBackCommands = tabInfo.chromeBrowser.contentWindow.commandController._callbackCommands;
      // backup wrapped functions:
      // callBackCommands.quickFilters_cmd_moveMessage = callBackCommands.cmd_moveMessage;
      // monkey foldertree patch drop method
      QuickFolders.patchFolderTree(tabInfo);
    });

  if (window.QuickFolders.Util.versionGreaterOrEqual(window.QuickFolders.Util.Appversion, "102")) {
    WL.injectCSS("chrome://quickfolders/content/skin/qf-102.css");
  }
  window.QuickFolders.Util.notifyTools.notifyBackground({ func: "initActionButton" });

  window.QuickFolders.quickMove.initLog();
  window.addEventListener("QuickFolders.BackgroundUpdate", window.QuickFolders.initLicensedUI);
  const QI = window.QuickFolders.Interface;

  mylisteners["updateFoldersUI"] = QI.updateFoldersUI.bind(QI);
  mylisteners["updateAllTabs"] = QI.updateAllTabs.bind(QI);
  mylisteners["updateUserStyles"] = QI.updateUserStyles.bind(QI);
  mylisteners["updateNavigationBar"] = QI.updateNavigationBar.bind(QI);
  mylisteners["toggleNavigationBars"] = QI.displayNavigationToolbar.bind(QI);
  mylisteners["updateQuickFoldersLabel"] = QI.updateQuickFoldersLabel.bind(QI);
  mylisteners["updateCategoryBox"] = QI.updateCategoryLayout.bind(QI);
  mylisteners["copyFolderEntriesToClipboard"] = QI.copyFolderEntriesToClipboard.bind(QI);
  mylisteners["pasteFolderEntriesFromClipboard"] = QI.pasteFolderEntriesFromClipboard.bind(QI);
  // function parameters in event.detail
  mylisteners["updateMainWindow"] = (event) =>
    QI.updateMainWindow.call(QI, event.detail ? event.detail.minimal : null);
  mylisteners["currentDeckUpdate"] = QI.currentDeckUpdate.bind(QI);
  mylisteners["initKeyListeners"] = window.QuickFolders.initKeyListeners.bind(window.QuickFolders);
  mylisteners["firstRun"] = window.QuickFolders.Util.FirstRun.init.bind(
    window.QuickFolders.Util.FirstRun
  );
  mylisteners["toggleFolderTree"] = window.QuickFolders.Interface.toggleFolderTree.bind(
    window.QuickFolders.Interface
  );
  mylisteners["focusFoldersBox"] = window.QuickFolders.Interface.setFocusTabs.bind(
    window.QuickFolders.Interface
  );

  toggleIcon = (event) => {
    window.QuickFolders.Util.logDebug("listener_doCommand()", event.detail);
    let element = {
      id: "context-quickFoldersIcon",
    };
    window.QuickFolders.Interface.onSelectIcon(element, event.detail);
  };
  removeIcon = (event) => {
    window.QuickFolders.Util.logDebug("listener_doCommand()", event.detail);
    let element = {
      id: "context-quickFoldersRemoveIcon",
    };
    window.QuickFolders.Interface.onRemoveIcon(element, event.detail);
  };
  addCurrentFolderToQF = (event) => {
    let element = {
      id: "context-quickFoldersAddTab",
    };
    // fake a dragsession
    window.QuickFolders.toolbarDragObserver.drop(
      element,
      { dummy: "not a dragSession!" },
      event.detail.detail
    );
  };

  mylisteners["toggleQuickFoldersIcon"] = toggleIcon;
  mylisteners["removeQuickFoldersIcon"] = removeIcon;
  mylisteners["addQuickFolderTab"] = addCurrentFolderToQF;

  for (let m in mylisteners) {
    window.addEventListener(`QuickFolders.BackgroundUpdate.${m}`, mylisteners[m]);
  }
  // make sure we do not get our install stuff _before_ our listeners are ready!!
  window.QuickFolders.Util.notifyTools.notifyBackground({ func: "listenersReady" });

  window.QuickFolders.initDelayed(WL); // should call updateMainWindow!

  window.QuickFolders.WL = WL;
  // this requires quickFilters.WL
  Services.scriptloader.loadSubScript(
    "chrome://quickfolders/content/quickfolders-ui-fixes.js",
    window,
    "UTF-8"
  );
}

// eslint-disable-next-line no-unused-vars
function onUnload(isAddOnShutDown) {
  let isError = false;
  // Disable the global notify notifications from background.
  window.QuickFolders.Util.notifyTools.removeAllListeners();
  try {
    window.removeEventListener("QuickFolders.BackgroundUpdate", window.QuickFolders.initLicensedUI);
  } catch (ex) {
    console.error(`QuickFolders - Error removing BackgroundUpdate listener:`, ex, window);
    isError = true;
  }

  for (let m in mylisteners) {
    try {
      window.removeEventListener(`QuickFolders.BackgroundUpdate.${m}`, mylisteners[m]);
      window.QuickFolders.Util.logDebugOptional("events", `Successfully removed listener for ${m}`);
    } catch (ex) {
      console.error(`QuickFolders - Error removing listener for ${m}:`, ex);
      isError = true;
    }
  }

  // tidy up key listener!
  try {
    if (window.QuickFolders.keyListen) {
      window.QuickFolders.removeKeyListeners.call(window.QuickFolders, window);
      delete window.QuickFolders.keyListen;
    }
  } catch (ex) {
    console.error(`QuickFolders - Error removing key listener:`, ex, window);
    isError = true;
  }

  // if quickFilters buttons are in the UI, move them back to the hidden panel in the toolbar!
  function stashQuickFiltersButton(id, toParent) {
    let el = document.getElementById(id);
    if (el) {
      toParent.appendChild(el);
    }
  }
  try {
    let stashBox = document.getElementById("quickFilters-injected");
    if (stashBox) {
      stashQuickFiltersButton("quickfilters-current-listbutton", stashBox);
      stashQuickFiltersButton("quickfilters-current-searchfilterbutton", stashBox);
      stashQuickFiltersButton("quickfilters-current-runbutton", stashBox);
      stashQuickFiltersButton("quickfilters-current-msg-runbutton", stashBox);
    }
  } catch (ex) {
    console.error(`QuickFolders - Error stashing quickFilters buttons:`, ex);
    isError = true;
  }

  // remove all listeners
  try {
    window.QuickFolders.Interface.removeToolbarHiding.call(window.QuickFolders.Interface);
    MailServices.mailSession.RemoveFolderListener(window.QuickFolders.FolderListener);
    window.QuickFolders.removeTabEventListener.call(window.QuickFolders);
    //  window.QuickFolders.removeFolderPaneListener.call(window.QuickFolders);
  } catch (ex) {
    console.error("QuickFolders - remove remaining listener failed", ex);
    isError = true;
  }
  try {
    window.removeEventListener("activate", window.QuickFolders.themeHandler);
    window.removeEventListener("windowlwthemeupdate", window.QuickFolders.themeHandler);
    window.removeEventListener("toolbarvisibilitychange", window.QuickFolders.themeHandler);
  } catch (ex) {
    console.error("QuickFolders - removing theme event handler failed", ex);
    isError = true;
  }
  if (!isError & window.QuickFolders.Preferences.isDebug) {
    window.QuickFolders.Util.logHighlight("onUnload executed without throwing errors", {
      color: "lightyellow",
      background: "#00CC99",
    });
  }
}

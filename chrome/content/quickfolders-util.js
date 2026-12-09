"use strict";
/* BEGIN LICENSE BLOCK

  QuickFolders is released under the Creative Commons (CC BY-ND 4.0)
  Attribution-NoDerivatives 4.0 International (CC BY-ND 4.0) 
  For details, please refer to license.txt in the root folder of this extension

  END LICENSE BLOCK */

/*
  globals  
    
*/


var { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
var { FolderUtils } = ChromeUtils.importESModule("resource:///modules/FolderUtils.sys.mjs");

if (!QuickFolders.Filter) {QuickFolders.Filter = {};}

//if (!QuickFolders.Util)
QuickFolders.Util = {
  ADDON_ID: "quickfolders@curious.be",
  ADDON_NAME: "QuickFolders",
  ADDON_SUPPORT_MAIL: "axel.grude@gmail.com",
  FolderFlags: {
    // nsMsgFolderFlags
    MSG_FOLDER_FLAG_NEWSGROUP: 0x0001,
    MSG_FOLDER_FLAG_NEWSHOST: 0x0002,
    MSG_FOLDER_FLAG_MAIL: 0x0004,
    MSG_FOLDER_FLAG_TRASH: 0x0100,
    MSG_FOLDER_FLAG_SENTMAIL: 0x0200,
    MSG_FOLDER_FLAG_DRAFTS: 0x0400,
    MSG_FOLDER_FLAG_QUEUE: 0x0800,
    MSG_FOLDER_FLAG_INBOX: 0x1000,
    MSG_FOLDER_FLAG_TEMPLATES: 0x400000,
    MSG_FOLDER_FLAG_JUNK: 0x40000000,
    MSG_FOLDER_FLAG_ARCHIVES: 0x4000, // just a guess, used to be for category container
    //MSG_FOLDER_FLAG_SMART   : 0x10000, // another guess, used to be for categories, use MSG_FOLDER_FLAG_VIRTUAL instead
    MSG_FOLDER_FLAG_VIRTUAL: 0x0020,
    MSG_FOLDER_FLAG_GOTNEW: 0x00020000,
    MSG_FOLDER_FLAG_OFFLINE: 0x08000000,
  },
  ADVANCED_FLAGS: {
    NONE: 0x0000,
    SUPPRESS_UNREAD: 0x0001,
    SUPPRESS_COUNTS: 0x0002,
    EMAIL_RECURSIVE: 0x0004,
    CUSTOM_CSS: 0x0100,
    CUSTOM_PALETTE: 0x0200,
    IGNORE_QUICKJUMP: 0x0400,
    SETMAIL_UNREAD: 0x0800, // [Bug 26683]
  },
  // avoid these global objects
  Cc: Components.classes,
  Ci: Components.interfaces,
  mAppver: null,
  mAppName: null,
  mAppNameFull: "",
  mHost: null,
  mPlatformVer: null,
  mExtensionVer: null,
  lastTime: 0,
  stopWatchtime: new Map(),
  stopWatchtime_Summed: new Map(),

  // Utils is used to keep contact with the background and will request the current state of
  // some values during init and will update them if the background does a broadcast.
  init() {
    // Parent and child documents share this Util instance. Initialize once so
    // every consumer waits for the same license data and notification listener.
    return this._initPromise || (this._initPromise = this._init());
  },

  async _init() {
    const onBackgroundUpdates = (data) => {
      if (data.licenseInfo) {
        QuickFolders.Util.licenseInfo = data.licenseInfo;
        QuickFolders.Util.logDebugOptional(
          "notifications",
          "onBackgroundUpdates - dispatching licenseInfo ",
        );
        const event = new CustomEvent("QuickFolders.BackgroundUpdate");
        window.dispatchEvent(event);
      }
      // Event forwarder - take event from background script and forward to windows with appropriate listeners
      if (data.event) {
        // eslint-disable-next-line no-prototype-builtins
        if (
          // eslint-disable-next-line no-prototype-builtins
          !data.hasOwnProperty("window") ||
          data.window.includes(window.document.location.href.toString())
        ) {
          QuickFolders.Util.logDebugOptional(
            "notifications",
            `onBackgroundUpdates - dispatching custom event QuickFolders.BackgroundUpdate.${data.event}\n` +
              `into ${window.document.location.href.toString()}`,
          );
          let event;
          let n = { ...data }; // shallow copy using spread syntax
          delete n["event"]; // remove event from the copy and forward the rest on.
          if (Object.keys(n).length) {
            //
            // use CustomEvent.detail for transporting function parameters?
            event = new CustomEvent(`QuickFolders.BackgroundUpdate.${data.event}`, { detail: n });
          } else {
            event = new CustomEvent(`QuickFolders.BackgroundUpdate.${data.event}`);
          }
          window.dispatchEvent(event);
        }
      }
    };
    QuickFolders.Util.notifyTools.addListener(onBackgroundUpdates);
    QuickFolders.Util.licenseInfo = await QuickFolders.Util.notifyTools.notifyBackground({
      func: "getLicenseInfo",
    });
    if (!QuickFolders.Util.licenseInfo || QuickFolders.Util.licenseInfo.isValidated === false) {
      throw new Error("QuickFolders license information is unavailable because startup failed.");
    }
    QuickFolders.Util.platformInfo = await QuickFolders.Util.notifyTools.notifyBackground({
      func: "getPlatformInfo",
    });
    QuickFolders.Util.browserInfo = await QuickFolders.Util.notifyTools.notifyBackground({
      func: "getBrowserInfo",
    });
    QuickFolders.Util.addonInfo = await QuickFolders.Util.notifyTools.notifyBackground({
      func: "getAddonInfo",
    });
    QuickFolders.Util.logDebugOptional("notifications", {
      platformInfo: QuickFolders.Util.platformInfo,
      browserInfo: QuickFolders.Util.browserInfo,
      addonInfo: QuickFolders.Util.addonInfo,
    });
  },

  $: function (id) {
    // get an element from the main window for manipulating
    let doc = document; // we want the main document
    if (doc.documentElement && doc.documentElement.tagName) {
      if (doc.documentElement.tagName == "prefwindow" || doc.documentElement.tagName == "dialog") {
        const mail3PaneWindow = QuickFolders.Util.getMail3PaneWindow();
        if (mail3PaneWindow && mail3PaneWindow.document) {
          doc = mail3PaneWindow.document;
        }
      }
    }
    let elem = doc.getElementById(id);
    return elem;
  },

  enumProperties: function (v) {
    let txt = "";
    if (!v) {
      return "";
    }
    Object.getOwnPropertyNames(v).forEach((prop) => {
      let lbl = v[prop];
      switch (typeof lbl) {
        case "function":
          lbl = lbl.toString().substring(0, lbl.toString().indexOf(")") + 1);
          break;
        case "object":
          return;
      }
      txt += "  " + prop + ": " + lbl + "\n";
    });
    return txt;
  },

  get ApplicationVersion() {
    let appInfo = Services.appinfo;
    return appInfo.version;
  },

  get Appversion() {
    if (null == this.mAppver) {
      let appVer = this.ApplicationVersion.substr(0, 6);
      this.mAppver = parseFloat(appVer); // quick n dirty!
    }
    return this.mAppver;
  },

  get Application() {
    if (null == this.mAppName) {
      let appInfo = Services.appinfo;
      const THUNDERBIRD_ID = "{3550f703-e582-4d05-9a08-453d09bdfdc6}";
      const SEAMONKEY_ID = "{92650c4d-4b8e-4d2a-b7eb-24ecf4f6b63a}";
      const POSTBOX_ID = "postbox@postbox-inc.com";
      this.mAppNameFull = appInfo.name;
      switch (appInfo.ID) {
        case THUNDERBIRD_ID:
          return (this.mAppName = "Thunderbird");
        case SEAMONKEY_ID:
          return (this.mAppName = "SeaMonkey");
        case POSTBOX_ID:
          return (this.mAppName = "Postbox");
        default:
          this.mAppName = appInfo.name;
          this.logDebug("Unknown Application: " + appInfo.name + "\n" + "appInfo.id:" + appInfo.ID);
          return appInfo.name;
      }
    }
    return this.mAppName;
  },

  get ApplicationName() {
    return this.mAppNameFull;
  },

  get HostSystem() {
    const legacyMap = {
      mac: "darwin",
      linux: "linux",
      win: "winnt",
    };
    return legacyMap[QuickFolders.Util.platformInfo.os];
  },

  // return the button pressed:
  // 0 - ok / yes / default
  // 1 - cancel
  alert: function alert(msg, caption) {
    caption = caption || "QuickFolders";
    Services.prompt.alert(null, caption, msg);
  },

  get Version() {
    // this used to call VersionProxy() which opened quickfolders.init
    QuickFolders.Util.logDebug("Version() getter. addonInfo:", QuickFolders.Util.addonInfo);
    return QuickFolders.Util.addonInfo.version;
  },

  get VersionSanitized() {
    // List of unwanted tokens to strip from the version string
    const tokensToRemove = ["pre", "beta", "alpha", ".hc"];

    // Strip each token from the version string
    let pureVersion = QuickFolders.Util.Version;
    for (let token of tokensToRemove) {
      const cutOff = pureVersion.indexOf(token);
      if (cutOff > 0) {
        pureVersion = pureVersion.substring(0, cutOff);
      }
    }

    // Remove any trailing period
    return pureVersion.replace(/\.$/, "");
  },

  versionGreaterOrEqual: function (a, b) {
    let versionComparator = Services.vc;
    return versionComparator.compare(a, b) >= 0;
  },

  versionSmaller: function (a, b) {
    let versionComparator = Services.vc;
    return versionComparator.compare(a, b) < 0;
  },

  get folderPane() {
    try {
      const tabMail = tabmail || document.getElementById("tabmail"),
        about3Pane = tabMail.currentAbout3Pane;
      return about3Pane.folderPane;
    } catch {
      return null;
    }
  },

  get document3pane() {
    try {
      const tabInfo = window.gTabmail.currentTabInfo;
      return tabInfo?.chromeBrowser?.contentDocument;
    } catch (ex) {
      QuickFolders.Util.logException("get document3pane()", ex);
      return null;
    }
  },

  get window3pane() {
    const doc3 = this.document3pane;
    if (!doc3) {
      return null;
    }
    const win = doc3?.documentGlobal || doc3?.defaultView;

    if (!win) {
      throw new Error("3pane window not accessible from document context");
    }
    return win;
  },

  get folderTree() {
    if (!document) {
      return null;
    }
    const tabmail = document.getElementById("tabmail");
    if (!tabmail) {
      return null;
    }
    return tabmail.currentAbout3Pane.document.getElementById("folderTree");
  },

  get threadPane() {
    let doc = this.document3pane;
    if (!doc) {
      QuickFolders.Util.logHighlight("No threadPane() in this context.");
      return null;
    }
    return doc.querySelector("#threadPane");
  },

  get messagePane() {
    // retrieve the current message pane document
    if (!window.gTabmail?.currentAboutMessage) {
      return null;
    }
    return window.gTabmail?.currentAboutMessage.document;
  },

  getMail3PaneWindow: function getMail3PaneWindow() {
    let win3pane = Services.wm.getMostRecentWindow("mail:3pane");
    return win3pane;
  },

  getSingleMessageWindow: function getSingleMessageWindow() {
    let singleMessageWindow = Services.wm.getMostRecentWindow("mail:messageWindow");
    return singleMessageWindow;
  },

  get PlatformVersion() {
    if (null == this.mPlatformVer) {
      try {
        let appInfo = Services.appinfo;
        this.mPlatformVer = parseFloat(appInfo.platformVersion);
      } catch {
        this.mPlatformVer = 1.0; // just a guess
      }
    }
    return this.mPlatformVer;
  },

  slideAlert: function (title, text, icon) {
    /*  omit mx method until permissions issue is solved: */
    QuickFolders.Util.notifyTools.notifyBackground({
      func: "slideAlert",
      args: [title, text, icon],
    });
  },

  //  disableFeatureNotification: function disableFeatureNotification(featureName) {
  //    QuickFolders.Preferences.setBoolPref("proNotify." + featureName, false);
  //  } ,

  onCloseNotification: function onCloseNotification(eventType, notifyBox, notificationKey) {
    QuickFolders.Util.logDebug("onCloseNotification(" + notificationKey + ")");
    window.setTimeout(function () {
      // Postbox doesn't tidy up after itself?
      if (!notifyBox) {
        return;
      }
      let item = notifyBox.getNotificationWithValue(notificationKey);
      if (item) {
        // http://mxr.mozilla.org/mozilla-central/source/toolkit/content/widgets/notification.xml#164
        notifyBox.removeNotification(item, false); // skipAnimation
      }
    }, 200);
  },

  // goal - take validation out and put it into an async function

  hasValidLicense: function hasValidLicense() {
    if (!QuickFolders.Util.licenseInfo) {
      return false;
    }
    return QuickFolders.Util.licenseInfo.status == "Valid";
  },

  hasStandardLicense: function () {
    if (!QuickFolders.Util.licenseInfo) {
      return false;
    }
    return QuickFolders.Util.licenseInfo.keyType == 2;
  },

  /*
   * popupRestrictedFeature()
   * show a notification in main window with feature specific text and link to registration screen
   * @featureName - keyword, used for referrer!
   * @text - [optional] additional text
   * @level: 0 pro, 1 domain, 2 standard. defaults to pro feature
   */
  popupRestrictedFeature: async function (featureName, text = "", level = 0) {
    let notifyBox;
    const util = QuickFolders.Util,
      prefs = QuickFolders.Preferences,
      licenseInfo = util.licenseInfo,
      levelSelect = level == 2 ? "standard" : "premium";
    if (util.hasValidLicense()) {
      switch (level) {
        case 0: // premium feature
          if (licenseInfo.keyType == 0 || licenseInfo.keyType == 1) {
            return;
          }
          break;
        case 1: // domain feature (future usage)
          if (licenseInfo.keyType == 1) {
            return;
          }
          break;
        case 2: // standard feature
          if (licenseInfo.keyType >= 0) {
            return;
          }
          break;
      }
    }

    // is notification disabled?
    try {
      util.logDebugOptional("premium", `popupRestrictedFeature(${featureName}, ${text}, ${level})`);

      // log setting extensions.quickfolders.proNotify.<featureName>
      let usage = prefs.getIntPref("premium." + featureName + ".usage");
      usage++;
      await prefs.setIntPref("premium." + featureName + ".usage", usage);
    } catch {;}

    if (typeof specialTabs == "object" && specialTabs.msgNotificationBar) {
      notifyBox = specialTabs.msgNotificationBar;
    }
    let title = util.getBundleString(`qf.notification.${levelSelect}.title`),
      theText = util.getBundleString(`qf.notification.${levelSelect}.text`);
    theText = theText.replace("{1}", "'" + featureName + "'");
    theText = theText + "  " + text;

    let regBtn = util.getBundleString("qf.notification.premium.btn.getLicense"),
      hotKey = util.getBundleString("qf.notification.premium.btn.hotKey"),
      nbox_buttons;
    // overwrite for renewal
    if (QuickFolders.Util.licenseInfo.isExpired) {
      regBtn = util.getBundleString("qf.notification.premium.btn.renewLicense");
    } else if (licenseInfo.keyType == 2) {
      // overwrite for upgrade
      regBtn = util.getBundleString("qf.notification.premium.btn.upgrade");
    }
    if (notifyBox) {
      let notificationKey = "quickfolders-proFeature";
      util.logDebugOptional("premium", "configure buttons…");
      // button for disabling this notification in the future
      nbox_buttons = [
        {
          label: regBtn,
          accessKey: hotKey,
          callback: function () {
            let requiredEdition = "";
            if (level === 0) {
              requiredEdition = "pro";
            } else if (level === 2) {
              requiredEdition = "standard";
            }
            util.notifyTools.notifyBackground({
              func: "openRegistrationTab",
              feature: featureName,
              requiredEdition,
            });
          },
          popup: null,
        },
      ];

      if (notifyBox) {
        let item = notifyBox.getNotificationWithValue(notificationKey);
        if (item) {
          notifyBox.removeNotification(item, false);
        }
      }

      util.logDebugOptional("premium", "notifyBox.appendNotification()…");
      const imgSrc = "chrome://quickfolders/content/skin/ico/proFeature.png";
      const newNotification = await notifyBox.appendNotification(
        notificationKey, // "String identifier that can uniquely identify the type of the notification."
        {
          priority: notifyBox.PRIORITY_INFO_HIGH,
          label: theText,
        },
        nbox_buttons, // no buttons
      );

      let containerSelector; //
      switch (newNotification?.messageImage?.tagName) {
        case "span":
          containerSelector = ".container"; // Tb 115
          break;
        case "img":
          containerSelector = ".icon-container"; // Tb 128
          break;
      }

      if (containerSelector) {
        // style needs to go into shadowroot
        let linkEl = document.createElement("link");
        linkEl.setAttribute("rel", "stylesheet");
        linkEl.setAttribute("href", "chrome://quickfolders-skins/content/qf-notifications.css");
        newNotification.shadowRoot.insertBefore(
          linkEl,
          newNotification.shadowRoot.firstChild.nextSibling,
        );

        let container = newNotification.shadowRoot.querySelector(containerSelector);
        if (container) {
          let im = document.createElement("img");
          im.setAttribute("src", imgSrc);
          im.classList.add("messageImage");
          // replace the standard "warning" icon:
          let standardIcon = newNotification.shadowRoot.querySelector(".icon");
          container.insertBefore(im, standardIcon);
          container.removeChild(standardIcon);
        }
      }
    } else {
      // code should not be called, on SM we would have a sliding notification for now
      // fallback for systems that do not support notification (currently: SeaMonkey)
      util.logDebugOptional("premium", "fallback for systems without notification-box…");
      Services.prompt.alert(null, title, theText);
    }
  },

  getSystemColor: function getSystemColor(sColorString) {
    function hex(x) {
      return ("0" + parseInt(x).toString(16)).slice(-2);
    }

    let getContainer = function () {
      let div = QuickFolders.Interface.FoldersBox;
      if (div) {
        return div;
      }
      return QuickFolders.Util.$("qf-options-prefpane");
    };

    const prefs = QuickFolders.Preferences;

    try {
      let container = getContainer();
      if (!container) {
        return sColorString;
      }

      if (sColorString.startsWith("rgb")) {
        // rgb colors.
        let components = sColorString.match(
            /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d+(?:\.\d+)?))?\)$/,
          ),
          hexColor = "#" + hex(components[1]) + hex(components[2]) + hex(components[3]); // ignore transparency
        return hexColor;
      }
      let theColor, // convert system colors such as menubackground etc. to hex
        d = document.createXULElement
          ? document.createXULElement("div")
          : document.createElement("div");
      d.style.color = sColorString;
      container.appendChild(d);
      theColor = window.getComputedStyle(d, null).color;
      container.removeChild(d);

      if (theColor.search("rgb") == -1) {
        return theColor; // unchanged
      } else {
        // rgb colors.
        theColor = theColor.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d+(?:\.\d+)?))?\)$/);
        let hexColor = "#" + hex(theColor[1]) + hex(theColor[2]) + hex(theColor[3]);
        return hexColor;
      }
    } catch (ex) {
      // Bug 26387
      if (prefs.isDebug) {
        // eslint-disable-next-line no-debugger
        debugger;
      }
      this.logException("getSystemColor(" + sColorString + ") failed", ex);
      return "#000000";
    }
  },

  getRGBA: function getRGBA(hexIn, alpha) {
    function cutHex(h) {
      let rv = h.toString().charAt(0) == "#" ? h.substring(1, 7) : h;
      return rv.toString();
    }
    function HexToR(h) {
      return parseInt(h.substring(0, 2), 16);
    }
    function HexToG(h) {
      return parseInt(h.substring(2, 4), 16);
    }
    function HexToB(h) {
      return parseInt(h.substring(4, 6), 16);
    }

    let hex = hexIn,
      isRGB = hexIn.indexOf("rgb") >= 0,
      isRGBA = hexIn.indexOf("rgba") >= 0;
    if (isRGB) {
      // inject alpha value:
      let li = isRGBA
        ? hexIn.lastIndexOf(",") // replace alpha
        : hexIn.indexOf(")"); // append alpha
      hex = hexIn.substring(0, li) + "," + alpha.toString() + ")";
      if (!isRGBA) {
        hex = hex.replace("rgb", "rgba");
      }
      return hex;
    } else {
      try {
        if (hex.charAt(0) == "#") {
          parseInt(cutHex(hex), 16);
        } else {
          hex = QuickFolders.Util.getSystemColor(hex);
        }
      } catch {
        hex = QuickFolders.Util.getSystemColor(hex);
      }
    }
    if (hex) {
      // 6 digit hex string
      hex = cutHex(hex);
      let r = HexToR(hex).toString();
      let g = HexToG(hex).toString();
      let b = HexToB(hex).toString();
      return "rgba(" + r + "," + g + "," + b + "," + alpha.toString() + ")";
    } else {
      QuickFolders.Util.logDebugOptional("css", "Can not retrieve color value: " + hexIn);
      return "#666";
    }
  },

  clearChildren: function clearChildren(element, withCategories) {
    if (!element) {
      return;
    }
    QuickFolders.Util.logDebugOptional(
      "events",
      "clearChildren(withCategories= " + withCategories + ")",
    );
    if (withCategories) {
      while (element.children.length > 0) {
        element.removeChild(element.children[0]);
      }
    } else {
      let nCount = 0; // skip removal of category selection box
      while (element.children.length > nCount) {
        if (element.children[nCount].id == "QuickFolders-Category-Box") {
          nCount++;
        } else {
          element.removeChild(element.children[nCount]);
        }
      }
    }
  },

  // ensureNormalFolderView: switches the current folder view to the "all" mode
  // - only call after having checked that current folder index can not be determined!
  ensureNormalFolderView: function ensureNormalFolderView() {
    try {
      //default folder view to "All folders", so we can select it
      var tabmail = document.getElementById("tabmail");
      const folderPane = tabmail.currentAbout3Pane.folderPane;
      if (!folderPane.activeModes.includes("all")) {
        // Force showing all!
        let modes = folderPane.activeModes;
        modes.push("all");
        folderPane.activeModes = modes;
      }
    } catch (ex) {
      //loadFolderView() might be undefined at certain times, ignore this problem
      this.logException("ensureNormalFolderView failed: ", ex);
    }
  },

  // find the first mail tab representing a folder and open it
  // extension: pass in preferred folder and open that tab if it exists
  // if we already are on a folder view, do nothing!
  ensureFolderViewTab: function ensureFolderViewTab(folder = null) {
    const util = QuickFolders.Util;
    let found = false,
      tabmail = document.getElementById("tabmail");
    if (tabmail) {
      let tab = tabmail.selectedTab;

      if (tab) {
        let tabMode = this.getTabMode(tab);
        util.logDebugOptional("mailTabs", "ensureFolderViewTab - current tab mode: " + tabMode);
        if (tabMode != "folder" && tabMode != "mail3PaneTab") {
          // move focus to a messageFolder view instead!! otherwise TB3 would close the current message tab
          // switchToTab
          // iterate tabs
          let tabInfoCount = util.getTabInfoLength(tabmail);
          let firstFound = -1;
          for (let i = 0; i < tabInfoCount; i++) {
            let info = util.getTabInfoByIndex(tabmail, i);
            if (info && this.getTabMode(info) == "folder") {
              util.logDebugOptional("mailTabs", "switching to tab: " + info.title);
              if (firstFound < 0) {
                firstFound = i;
              }
              if (!folder) {
                break;
              } else {
                let fD = info ? info.folderDisplay : null;
                if (
                  fD.view &&
                  fD.view.displayedFolder &&
                  folder.URI == fD.view.displayedFolder.URI
                ) {
                  firstFound = i;
                  break; // this is the one we want
                }
              }
            }
          }
          if (firstFound >= 0) {
            tabmail.switchToTab(firstFound);
            found = true;
          }

          // if it can't find a tab with folders ideally it should call openTab to display a new folder tab
          for (let i = 0; !found && i < tabInfoCount; i++) {
            let info = util.getTabInfoByIndex(tabmail, i);
            if (info && util.getTabMode(info) != "mailMessageTab") {
              util.logDebugOptional(
                "mailTabs",
                "Could not find folder tab - switching to msg tab: " + info.title,
              );
              tabmail.switchToTab(i);
              break;
            }
          }
        }
      }
    }
    return found;
  },

  showStatusMessage: function (s, isTimeout) {
    try {
      const win = Services.wm.getMostRecentWindow("mail:3pane"),
        sb = win.document.getElementById("status-bar");
      if (!sb) {
        MsgStatusFeedback.showStatusString(s);
        return;
      }
      const sbt = sb.querySelector("#statusTextBox");
      const el = sbt.querySelector("#statusText");
      el.label = s;
      if (isTimeout) {
        // erase my status message after 5 secs
        win.setTimeout(function () {
          if (el.label === s) {
            // remove my message if it is still there
            el.label = "";
          }
        }, 5000);
      }
    } catch (ex) {
      this.logToConsole("showStatusMessage - " + ex);
      MsgStatusFeedback.showStatusString(s);
    }
  },

  getFolderUriFromDropData: function getFolderUriFromDropData(evt, dragSession) {
    const Cc = Components.classes;
    const Ci = Components.interfaces;
    let trans = Cc["@mozilla.org/widget/transferable;1"].createInstance(Ci.nsITransferable);
    trans.addDataFlavor("text/x-moz-folder");
    trans.addDataFlavor("text/x-moz-newsfolder");
    if (!dragSession) {
      dragSession = Cc["@mozilla.org/widget/dragservice;1"]
        .getService(Ci.nsIDragService)
        .getCurrentSession(window);
    }

    // alert ("numDropItems = " + dragSession.numDropItems + ", isDataFlavorSupported=" + dragSession.isDataFlavorSupported("text/x-moz-folder"));

    dragSession.getData(trans, 0);

    let dataObj = new Object(),
      len = new Object(),
      types = Array.from(evt.dataTransfer.mozTypesAt(0)),
      contentType = types[0],
      flavour = contentType; // dropData.flavour ? dropData.flavour.contentType : dragSession.dataTransfer.items[0].type;
    try {
      trans.getTransferData(flavour, dataObj, len);

      if (dataObj) {
        dataObj = dataObj.value.QueryInterface(Components.interfaces.nsISupportsString);
        let sourceUri = dataObj.data.substring(0, len.value);
        return sourceUri;
      }
    } catch (e) {
      if (evt.dataTransfer.mozGetDataAt) {
        let f = evt.dataTransfer.mozGetDataAt(flavour, 0);
        if (f && f.URI) {
          return f.URI;
        }
      }
      this.logToConsole("getTransferData " + e);
    }

    return null;
  },

  getFolderFromDropData: function getFolderFromDropData(evt, dragSession) {
    let msgFolder = null;

    let uri = this.getFolderUriFromDropData(evt, dragSession); // older gecko versions.
    if (!uri) {
      return null;
    }
    msgFolder = QuickFolders.Model.getMsgFolderFromUri(uri, true).QueryInterface(
      Components.interfaces.nsIMsgFolder,
    );

    return msgFolder;
  },

  isVirtual: function isVirtual(folder) {
    if (!folder) {
      return true;
    }
    if (this.FolderFlags.MSG_FOLDER_FLAG_VIRTUAL & folder.flags) {
      return true;
    }
    return folder?.username == "nobody" || folder?.hostname == "smart mailboxes";
  },

  // change: let's pass back the messageList that was moved / copied
  moveMessages: async function (targetFolder, messageUris, makeCopy) {
    const Ci = Components.interfaces,
      Cr = Components.results,
      util = QuickFolders.Util,
      // Thunderbird 162 replaced the message-window argument with isUserAction.
      // Earlier versions still use the window for prompts and undo.
      copyContext = util.versionGreaterOrEqual(util.ApplicationVersion, "162.0")
        ? true
        : (top?.msgWindow || window.msgWindow || null);

    const isMove = !makeCopy;
    let step = 0;
    if (!messageUris) {
      return null;
    }
    try {
      try {
        util.logDebugOptional(
          "dnd,quickMove,moveCopy",
          "QuickFolders.Util.moveMessages: target = " +
            (targetFolder.prettyName || targetFolder.localizedName) +
            ", makeCopy=" +
            makeCopy,
        );
      } catch (e) {
        util.alert("QuickFolders.Util.moveMessages:" + e);
      }

      if (targetFolder.flags & this.FolderFlags.MSG_FOLDER_FLAG_VIRTUAL) {
        util.slideAlert(
          "QuickFolders moveMessages()",
          util.getBundleString(
            "qfAlertDropFolderVirtual",
            "you can not drop messages to a search folder",
          ),
        );
        return null;
      }
      let messageList = [];
      step = 2;

      // copy what we need...
      let messageIdList = [],
        readStatus = QuickFolders.Preferences.getIntPref("moveMailStatus.set"),
        isStatusQuickMove = QuickFolders.Preferences.getBoolPref("moveMailStatus.quickMove"),
        isQuickMove = QuickFolders.quickMove.isActive,
        // isMarkAsRead = QuickFolders.Preferences.getBoolPref('markAsReadOnMove'),
        bookmarks = QuickFolders.bookmarks,
        isTargetDifferent = false,
        sourceFolder;
      util.logDebug(`moveMessages  with readStatus = ${readStatus}`);
      const segmentedMsgArray = []; // group messages by source folder...

      for (let i = 0; i < messageUris.length; i++) {
        let messageUri = messageUris[i],
          Message = MailServices.messageServiceFromURI(messageUri).messageURIToMsgHdr(messageUri),
          bookmarked = bookmarks.indexOfEntry(messageUri);

        let segment = segmentedMsgArray.find((e) => e.folder == Message.folder);
        if (segment) {
          // if a source folder is already found, add info to messages array.
          let newMsgs = segment.messages;
          newMsgs.push({ msg: Message, uri: messageUri });
          segment.messages = newMsgs;
        } else {
          // create new segment
          let newMsgs = [{ msg: Message, uri: messageUri }];
          segmentedMsgArray.push({
            folder: Message.folder,
            messages: newMsgs,
          });
        }

        if (!isQuickMove || (isQuickMove && isStatusQuickMove)) {
          switch (readStatus) {
            case 1:
              Message.markRead(false);
              util.logDebug(`setting message '${Message.mime2DecodedSubject}' to Status [unread].`);
              break;
            case 2:
              Message.markRead(true);
              util.logDebug(`setting message '${Message.mime2DecodedSubject}' to Status [read].`);
              break;
          }
        }
        step = 3;
        // if we move emails, check our reading list and invalidate matching items!
        if (!makeCopy && bookmarked >= 0) {
          let entry = bookmarks.Entries[bookmarked];
          // overwrite the folder URI: we will hope to find it here after being moved
          if (entry.FolderUri != targetFolder.URI) {
            bookmarks.dirty = true;
            util.logDebug(
              `Moving Mail from ${entry.Uri} to folder ${targetFolder.URI} \n` +
              "Reading List item marked as invalid.",
            );
            entry.FolderUri = targetFolder.URI;
            entry.invalid = true;
            entry.messageId = Message.messageId; // preserve MessagId as entry.Uri will be always WRONG
          }
        }
        messageList.push(Message);
      }

      for (let j = 0; j < segmentedMsgArray.length; j++) {
        let segment = segmentedMsgArray[j]; // [issue 335] - avoid triggering multiple times from same folder.

        // [TbSync adds a folderlistener for each message] see:
        // https://searchfox.org/comm-central/rev/fcc92f7c9ace528bfeeacc9b07518e54d52b111e/mail/components/extensions/parent/ext-messages.js#1311
        // [issue 23]  quick move from search list fails if first mail is already in target folder

        sourceFolder = segment.folder.QueryInterface(Ci.nsIMsgFolder);
        if (sourceFolder != targetFolder) {
          isTargetDifferent = true;
        }
        util.logDebugOptional(
          "moveCopy",
          `Copying/Moving ${segment.messages.length} messages from ${
            sourceFolder.prettyName || sourceFolder.localizedName
          } to ${targetFolder.prettyName || targetFolder.localizedName} `,
        );

        // from https://searchfox.org/comm-central/source/mail/components/extensions/parent/ext-messages.js#195
        try {
          // [issue 328] function only supports moving mail from a single source folder! => hence moved into for..loop
          let msgHeaders = []; // = segment.messages.map(({ msg }) => msg);
          let origIds = []; // segment.messages.map(({ msg }) => msg.messageId);
          for (let m = 0; m < segment.messages.length; m++) {
            msgHeaders.push(segment.messages[m].msg);
            origIds.push(segment.messages[m].msg.messageId);
          }

          // eslint-disable-next-line no-unused-vars
          const p = await new Promise((resolve, reject) => {
            // AUTF8String getMessageId()
            // [issue 480] - [Bug 1887047]
            // camelCase methods new since Thunderbird 125
            const param5 = {
              onStartCopy() {},
              onProgress(_progress, _progressMax) {},
              setMessageKey(_key) {},
              getMessageId(_messageId) {
                return null;
              },
              onStopCopy(status) {
                if (status == Cr.NS_OK) {
                  resolve(); // returns to await
                } else {
                  reject(status); // this throws !
                }
              },

              OnStartCopy() {},
              OnProgress(_progress, _progressMax) {},
              SetMessageKey(_key) {},
              GetMessageId(_messageId) {},
              OnStopCopy(status) {
                if (status == Cr.NS_OK) {
                  resolve(); // returns to await
                } else {
                  reject(status); // this throws !
                }
              },
            };
            MailServices.copy.copyMessages(
              sourceFolder,
              msgHeaders,
              targetFolder,
              isMove && sourceFolder.canDeleteMessages,
              param5,
              copyContext, // isUserAction in TB 162+, otherwise nsIMsgWindow
              true, // allowUndo
            );
          });
          // we get here only after success!
          // fix bookmarks

          messageIdList.push(...origIds); // [issue 385] do not wrap array in array!
          QuickFolders.CopyListener.onStopCopy(status);
        } catch (ex) {
          Components.utils.reportError(ex);
          throw new Error(`Error ${isMove ? "moving" : "copying"} message: ${ex.message}`);
        }
      }

      step = 4;
      if (!isTargetDifferent) {
        util.slideAlert(
          "QuickFolders",
          "Nothing to do: Message is already in folder: " +
            (targetFolder.prettyName || targetFolder.localizedName),
        );
        return null;
      }

      // [issue 132] Shift-M opens a new tab after moving the message...
      // if we move the email and are in a single message window, we need to jump to the next unread mail first!
      const tabmail = document.getElementById("tabmail"),
        currentTabId = tabmail.currentTabInfo.tabId; //  currentTabInfo = tabmail.tabInfo[QuickFolders.tabContainer.tabbox.selectedIndex]
      let moveFromSingleMailTab = false;
      if (!makeCopy && QuickFolders.Interface.CurrentTabMode == "mailMessageTab") {
        moveFromSingleMailTab = true;
        // either go to the next mail... or close the tab
        if (QuickFolders.quickMove.Settings.isGoNext) {
          goDoCommand("cmd_nextMsg");
          QuickFolders.Interface.ensureCurrentFolder();
        }
        try {
          tabmail.currentTabInfo.browser.focus();
          // document.getElementById('messagepane').focus();
        } catch (ex) {
          console.log(ex);
        }
      }

      step = 6;
      targetFolder = targetFolder.QueryInterface(Ci.nsIMsgFolder);
      step = 7;
      util.logDebugOptional(
        "dnd,quickMove,dragToNew",
          `QuickFolders.Util.moveMessages() calling copyMessages (
sourceFolder = ${sourceFolder.prettyName || sourceFolder.localizedName} ,
messages = ${messageList} ,
destinationFolder = ${targetFolder.prettyName || targetFolder.localizedName} ,
isMove = ${isMove} 
listener = ${QuickFolders.CopyListener} ,
copyContext = ${copyContext} ,
allowUndo = true)`,
      );
      let currentTab = tabmail.selectedTab;

      // workaround to sync imap server:
      // if (targetFolder.server.type == "imap") {..}
      if (!isQuickMove || (isQuickMove && isStatusQuickMove)) {
        try {
          if (readStatus) {
            let isRead;
            switch (readStatus) {
              case 1:
                isRead = false;
                util.logDebug(`Setting ${messageList.length} messages to Status [unread].`);
                break;
              case 2:
                isRead = true;
                util.logDebug(`Setting ${messageList.length} messages to Status [read].`);
                break;
            }
            // Problem: in quickMove, array may contain mails from multiple source folders!
            sourceFolder.markMessagesRead(messageList, isRead);
          }
        } catch (ex) {
          util.logException("sync Read status", ex);
        }
      }

      // support move / copy to XXX again
      try {
        Services.prefs.setCharPref("mail.last_msg_movecopy_target_uri", targetFolder.URI);
        await Services.prefs.setBoolPref("mail.last_msg_movecopy_was_move", isMove);
      } catch (ex) {
        util.logException("Setting 'move to folder X again' failed", ex);
      }

      step = 8;
      util.touch(targetFolder); // set MRUTime
      if (moveFromSingleMailTab && currentTabId > 0 && !QuickFolders.quickMove.Settings.isGoNext) {
        // close single message tab:
        if (currentTabId == tabmail.currentTabInfo.tabId) {
          // TO DO: goto corresponding folder tab or at least tab 0
          util.ensureFolderViewTab(sourceFolder);
          // now close the tab Tb opened.
          tabmail.closeTab(currentTab, false);
        }
      }
      return messageIdList; // we need the first element for further processing
    } catch (e) {
      console.trace(`Exception in QuickFolders.Util.moveMessages, step ${step}:\n${e}`);
    }
    return null;
  },

  // Set the MRU time for a folder to make it appear in recent folders list
  touch: function (folder) {
    const util = QuickFolders.Util,
      FLAGS = util.FolderFlags;
    try {
      if (!folder) {
        util.logDebug("util.touch called with null folder");
        return;
      }
      // special folders we do not want / need in recent history:
      if (
        folder.flags &
        (FLAGS.MSG_FOLDER_FLAG_TRASH |
          FLAGS.MSG_FOLDER_FLAG_SENTMAIL |
          FLAGS.MSG_FOLDER_FLAG_QUEUE |
          FLAGS.MSG_FOLDER_FLAG_JUNK |
          FLAGS.MSG_FOLDER_FLAG_ARCHIVES |
          FLAGS.MSG_FOLDER_FLAG_DRAFTS)
      ) {
        return;
      }
      if (folder.SetMRUTime) {
        folder.SetMRUTime();
      } else {
        let ct = parseInt(new Date().getTime() / 1000); // current time in secs
        folder.setStringProperty("MRUTime", ct);
      }
      let time = folder.getStringProperty("MRUTime");
      util.logDebug(
        "util.touch(" +
          (folder.prettyName || folder.localizedName) +
          ")\n" +
          time +
          "\n" +
          util.getMruTime(folder),
      );
    } catch (ex) {
      util.logException("util.touch failed on " + (folder.prettyName || folder.localizedName), ex);
    }
  },

  getMruTime: function (fld) {
    let theDate = "no date";
    if (typeof fld.getStringProperty != "undefined") {
      try {
        let mru = fld.getStringProperty("MRUTime");
        if (mru) {
          let dt = new Date(Number(mru) * 1000);
          theDate =
            `${dt.getDate().toString()}/${dt.getMonth() + 1}` +
            " " +
            `${dt.getHours()}:${dt.getMinutes()}:${dt.getSeconds()}`;
        }
      } catch {;}
    }
    return theDate;
  },

  getTabInfoLength: function (tabmail) {
    if (!tabmail.tabInfo) {
      return 0;
    }
    return tabmail.tabInfo.length;
  },

  getTabInfoByIndex: function getTabInfoByIndex(tabmail, idx) {
    if (tabmail?.tabInfo?.length) {
      return tabmail.tabInfo[idx];
    }
    this.logDebug(
      `getTabInfoByIndex(${tabmail}, ${idx}) fails: check tabInfo length! = ${tabmail.tabInfo}`,
    );
    console.log(tabmail);
    return null;
  },

  getTabMode: function getTabMode(tab) {
    if (tab.mode) {
      // Tb / Sm
      return tab.mode.name;
    }
    return "";
  },

  // if folder is deleted we should not throw an error!
  get CurrentFolder() {
    const util = QuickFolders.Util;
    let aFolder,
      currentURI = null;
    if (typeof gTabmail != "undefined" && gTabmail.currentTabInfo) {
      aFolder = gTabmail.currentTabInfo.folder || null;
      return aFolder;
    }
    if (typeof gFolderDisplay != "undefined" && gFolderDisplay.displayedFolder) {
      currentURI = gFolderDisplay.displayedFolder.URI;
      // in search result folders, there is no current URI!
      if (!currentURI) {
        return null;
      }
      try {
        aFolder = QuickFolders.Model.getMsgFolderFromUri(currentURI, true).QueryInterface(
          Components.interfaces.nsIMsgFolder,
        ); // inPB case this is just the URI, not the folder itself??
      } catch (ex) {
        util.logException(ex, "QuickFolders.Util.CurrentFolder (getter) failed.");
        return null;
      }
    } else {
      if (window.messageBrowser) {
        // single message window
        aFolder = window.messageBrowser.contentDocument.defaultView.gMessage.folder;
      }
    }
    return aFolder;
  },

  /**
   * Returns a new filename that is guaranteed to not be in the Set
   * of existing names.
   *
   * Example use:
   *   suggestUniqueFileName("testname", ".txt", Set("testname", "testname1"))
   *   returns "testname2.txt"
   * Does not check file system for existing files.
   *
   * @param aIdentifier     proposed filename
   * @param aType           extension
   * @param aExistingNames  a Set of names already in use
   */
  suggestUniqueFileName: function suggestUniqueFileName(aIdentifier, aType, aExistingNames) {
    let suffix = 1,
      base = validateFileName(aIdentifier), // mail/base/content/utilityOverlay.js or mozilla/toolkit/content/contentAreaUtils.js
      suggestion = base + aType;
    while (true) {
      if (!aExistingNames.has(suggestion)) {
        break;
      }
      suggestion = base + suffix + aType;
      suffix++;
    }

    return suggestion;
  },

  // Fills the passed in array with the uris of all currently selected messages.
  getSelectedMessages: function (selectedMessageUris) {
    if (!selectedMessageUris) {
      selectedMessageUris = [];
    }
    let selectedMessages = [];
    let contentWin = gTabmail.currentTabInfo.chromeBrowser.contentWindow;
    if (contentWin.gMessage) {
      selectedMessages = [contentWin.gMessage];
    } else if (contentWin.gDBView) {
      selectedMessages = contentWin.gDBView.getSelectedMsgHdrs();
    }
    // we can also read message.properties (list of property ids)
    // read with message.getStringProperty("subject")
    selectedMessages.forEach((hdr) => {
      selectedMessageUris.push(hdr.folder.getUriForMsg(hdr));
    });
    return selectedMessages;
  },

  getSelectedMsgUris: function () {
    let messageUris = [];
    this.getSelectedMessages(messageUris);
    return messageUris;
  },

  getFriendlyMessageLabel: function getFriendlyMessageLabel(hdr) {
    let fromName = hdr.mime2DecodedAuthor,
      date,
      maxLen = QuickFolders.Preferences.maxSubjectLength,
      subject = hdr.mime2DecodedSubject.substring(0, maxLen);
    if (hdr.mime2DecodedSubject.length > maxLen) {
      subject += "\u2026".toString(); // ellipsis
    }
    let matches = fromName.match(/([^<]+)\s<(.*)>/);
    if (matches && matches.length >= 2) {
      fromName = matches[1];
    }
    try {
      date = new Date(hdr.date / 1000).toLocaleString();
    } catch {
      date = "";
    }
    return `${fromName}: ${subject ? subject + " - " : ""}${date}`;
  },

  threadPaneOnDragStart: function (aEvent) {
    QuickFolders.Util.logDebugOptional(
      "dnd",
      `threadPaneOnDragStart(${aEvent.originalTarget.localName}${
        aEvent.isThread ? ", thread=true" : ""
      })`,
    );
    if (aEvent.originalTarget.localName != "toolbarbutton") {
      return;
    }

    let messageUris = this.getSelectedMsgUris();
    if (!messageUris) {
      return;
    }
    let fileNames = new Set(),
      uniqueFileName = "",
      count = 0;

    // dragging multiple messages to desktop does not
    // currently work, pending core fixes for
    // multiple-drop-on-desktop support. (bug 513464)
    let summary = "";
    for (let i in messageUris) {
      let message = messageUris[i];
      // copy message URLs:
      let msgService = MailServices.messageServiceFromURI(message),
        msgUrl = msgService.getUrlForUri(message),
        spec = msgUrl.spec;
      aEvent.dataTransfer.mozSetDataAt("text/x-moz-message", message, i);
      let header = MailServices.messageServiceFromURI(message).messageURIToMsgHdr(message),
        subject = header.mime2DecodedSubject;
      uniqueFileName = this.suggestUniqueFileName(subject.substr(0, 124), ".eml", fileNames);
      fileNames.add(uniqueFileName);
      try {
        aEvent.dataTransfer.mozSetDataAt("text/x-moz-url", spec, i);
        aEvent.dataTransfer.mozSetDataAt(
          "application/x-moz-file-promise-url",
          spec + "&fileName=" + uniqueFileName,
          i,
        );
        aEvent.dataTransfer.mozSetDataAt("application/x-moz-file-promise", null, i);
        count++;
        summary += "\n" + count + ".  " + QuickFolders.Util.getFriendlyMessageLabel(header);
      } catch (ex) {
        this.logException("threadPaneOnDragStart: error during processing message[" + i + "]", ex);
      }
    }
    aEvent.dataTransfer.dropEffect = "move";
    aEvent.dataTransfer.mozCursor = "auto";
    aEvent.dataTransfer.effectAllowed = "all"; // copyMove
    aEvent.dataTransfer.addElement(aEvent.originalTarget);
    QuickFolders.Util.logDebugOptional(
      "dnd",
      `threadPaneOnDragStart() ends: ${count} messages prepared:${summary}`,
    );
  },

  debugVar: function debugVar(value) {
    let str = "Value: " + value + "\r\n";
    for (let prop in value) {
      str += prop + " => " + value[prop] + "\r\n";
    }
    this.logDebug(str);
  },

  /**
   * stopWatch()
   *  function for profiling performance of certain functions
   * @cmd sets a stopwatch status
   *      "start" : start a timer
   *      "stop"  : measure time since last start or stop event
   *      "all"   : measure time since start altogether
   *      "reset" : reset timer
   * @map unique id for a stopwatch
   */
  stopWatch: function (cmd, map = "default") {
    if (!this.stopWatchtime.has(map)) {
      this.stopWatchtime.set(map, 0);
      this.stopWatchtime_Summed.set(map, 0);
    }

    let timePassed = "",
      endTime = new Date().getTime();
    try {
      // AG added time logging for test
      if (this.stopWatchtime.get(map) == 0 || cmd == "reset" || cmd == "start") {
        this.stopWatchtime.set(map, endTime);
        this.stopWatchtime_Summed.set(map, 0);
        return "[init stopWatch]";
      }
      let elapsed = endTime - this.stopWatchtime.get(map); //  time in milliseconds
      if (cmd == "stop" || cmd == "all") {
        this.stopWatchtime_Summed.set(map, this.stopWatchtime_Summed.get(map) + elapsed);
      }
      timePassed = "[" + elapsed + " ms]   ";
      this.stopWatchtime.set(map, endTime); // remember last time
    } catch {;}
    if (cmd == "reset" || cmd == "all") {
      timePassed = "[" + this.stopWatchtime_Summed.get(map) + " ms]";
      this.stopWatchtime_Summed.set(map, 0);
    }
    return timePassed;
  },

  logTime: function () {
    let timePassed = "",
      end = new Date(),
      endTime = end.getTime();
    try {
      // AG added time logging for test
      if (this.lastTime == 0) {
        this.lastTime = endTime;
        return "[logTime init]";
      }
      let elapsed = new String(endTime - this.lastTime); // time in milliseconds
      timePassed = "[" + elapsed + " ms]   ";
      this.lastTime = endTime; // remember last time
    } catch {;}
    return (
      `${end.getHours()}:${end.getMinutes()}:${end.getSeconds()}.${end.getMilliseconds()}  ` +
      timePassed
    );
  },

  // first argument is the option tag
  logWithOption: function (_a) {
    arguments[0] = `QuickFolders {${arguments[0].toUpperCase()}} ${QuickFolders.Util.logTime()}\n`;
    console.log(...arguments);
  },

  logToConsole: function logToConsole(_a) {
    let msg = `QuickFolders ${QuickFolders.Util.logTime()}\n`;
    console.log(msg, ...arguments);
  },

  // log a To Do item for issure 351 - Thunderbird 115 compatibility gap.
  logTb115: function (txt) {
    console.log(
      `%c[issue 351] TB115 - to do: %c${txt}`,
      "color:blue;",
      "background: blue; color:yellow;",
    );
  },

  // optional logging for important points in flow.
  logHighlight: function (
    txt,
    options = { color: "white", background: "rgb(80,0,0)", isDebug: true },
    ...args
  ) {
    if (typeof options == "string") {
      args.unshift(options); // insert as top = add as first additional args element
      options = { color: "white", background: "rgb(80,0,0)" }; // set color again
    }
    if (QuickFolders.Preferences.isDebug || options?.isDebug == false) {
      console.log(
        `QuickFolders %c${txt}`,
        `color: ${options.color}; background: ${options.background}`,
        ...args,
      );
    }
  },

  // flags
  // errorFlag    0x0   Error messages. A pseudo-flag for the default, error case.
  // warningFlag    0x1   Warning messages.
  // exceptionFlag  0x2   An exception was thrown for this case - exception-aware hosts can ignore this.
  // strictFlag     0x4
  logError: function (aMessage, aSourceName, stack, aLineNumber, aColumnNumber, aFlags) {
    let aCategory = "",
      scriptError = Components.classes["@mozilla.org/scripterror;1"].createInstance(
        Components.interfaces.nsIScriptError,
      );
    try {
      scriptError.init(aMessage, aSourceName, stack, aLineNumber, aColumnNumber, aFlags, aCategory);
      // Services.console.logMessage(scriptError);  => no output!!
      console.warn(
        aMessage,
        `aSourceName: ${aSourceName}, line: ${aLineNumber}, copl: ${aColumnNumber}, flg: ${aFlags}`,
        stack,
      );
    } catch {
      alert("logError failed: " + aMessage);
    }
  },

  logException: function logException(aMessage, ex) {
    let stack = "";
    if (typeof ex.stack != "undefined") {
      stack = ex.stack.replace("@", "\n  ");
    }
    // let's display a caught exception as a warning.
    let fn = ex.fileName || "?";
    this.logError(aMessage + "\n" + ex.message + "\n", fn, stack, ex.lineNumber, 0, 0x1);
  },

  logDebug: function (_a) {
    if (QuickFolders.Preferences.isDebug) {
      this.logToConsole(...arguments); /* ...msg */
    }
  },

  get isDebug() {
    return QuickFolders.Preferences.isDebug;
  },

  /**
   * only logs if debug mode is set and specific debug option are active
   *
   * @optionString {string}: comma delimited options
   * @msg {string}: text to log
   */
  logDebugOptional: function (optionString, _msg) {
    let options = optionString.split(",");
    for (let i = 0; i < options.length; i++) {
      let option = options[i];
      if (QuickFolders.Preferences.isDebugOption(option)) {
        this.logWithOption(...arguments);
        break; // only log once, in case multiple log switches are on
      }
    }
  },

  logFocus: function (origin) {
    try {
      let el = document.commandDispatcher.focusedElement;
      this.logDebug(origin + "- logFocus");
      if (el == null) {
        el = document.commandDispatcher.focusedWindow;
        this.logDebug("window focused: " + el.name);
      } else {
        QuickFolders.Util.logDebug(
          `element focused\nid: ${el.id}\n` +
            `tag: ${el.tag}\n` +
            `class: ${el.class}\n` +
            `container: ${el.container}`,
        );
      }
    } catch (e) {
      this.logDebug("logFocus " + e);
    }
  },

  logParents: function (elem, maxParents = Infinity) {
    let n = elem;
    let count = 0;

    while (n && count < maxParents) {
      try {
        console.log(
          `${n.tagName || n.nodeName} id=${n.id || "(no id)"} doc=${
            n.ownerDocument?.URL || "(no doc)"
          }`,
        );
      } catch {
        console.log(`${n.tagName || n.nodeName} id=${n.id || "(no id)"} doc=(error accessing doc)`);
      }
      n = n.parentNode;
      count++;
    }

    if (n) {
      console.log(`...stopped after ${maxParents} parent(s)`);
    }
  },

  about: function about() {
    // display the built in about dialog:
    // this code only works if called from a child window of the Add-Ons Manager!!
    //window.opener.gExtensionsView.builder.rebuild();
    window.opener.gExtensionsViewController.doCommand("cmd_about");
  },

  logIdentity: function logIdentity(id) {
    // debug a nsIMsgIdentity
    if (!id) {
      return "EMPTY id!";
    }
    let txt = "";
    try {
      // building this incremental in case of problems. I know this is bad for performance, because immutable strings.
      txt += "key: " + id.key + "\n";
      txt += "email:" + (id.email || "EMPTY") + "\n";
      txt += "fullName:" + (id.fullName || "EMPTY") + "\n";
      txt += "valid:" + (id.valid || "EMPTY") + "\n";
      txt += "identityName: " + id.identityName + "\n";
    } catch (ex) {
      this.logException("validateLicense (identity info:)\n" + txt, ex);
    }
    return txt;
  },

  getBaseURI: function baseURI(URL) {
    const hashPos = URL.indexOf("#"),
      queryPos = URL.indexOf("?");
    let baseURL = URL;

    if (hashPos > 0) {
      baseURL = URL.substr(0, hashPos);
    } else if (queryPos > 0) {
      baseURL = URL.substr(0, queryPos);
    }
    if (baseURL.endsWith("/")) {
      return baseURL.substr(0, baseURL.length - 1); // match "x.com" with "x.com/"
    }
    return baseURL;
  },

  findMailTab: function findMailTab(tabmail, URL) {
    const util = QuickFolders.Util;
    // mail: tabmail.tabInfo[n].browser
    let baseURL = util.getBaseURI(URL),
      numTabs = util.getTabInfoLength(tabmail);

    for (let i = 0; i < numTabs; i++) {
      let info = util.getTabInfoByIndex(tabmail, i);
      if (info.browser && info.browser.currentURI) {
        let tabUri = util.getBaseURI(info.browser.currentURI.spec);
        if (tabUri == baseURL) {
          tabmail.switchToTab(i);
          try {
            let params = {
              triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
            };
            info.browser.loadURI(URL, params);
          } catch (ex) {
            util.logException(ex);
          }
          return true;
        }
      }
    }
    return false;
  },

  // appends user=pro OR user=proRenew if user has a valid / expired license
  makeUriPremium: function (URL) {
    const util = QuickFolders.Util;
    try {
      // eslint-disable-next-line no-unused-vars
      const isPremiumLicense = util.hasValidLicense() || QuickFolders.Util.licenseInfo.isExpired;
    } catch {
      return URL;
    }

    try {
      let uType = "";
      if (QuickFolders.Util.licenseInfo.isExpired) {
        uType = "proRenew";
      } else if (util.hasValidLicense()) {
        if (util.hasStandardLicense()) {
          uType = "std";
        } else {
          uType = "pro";
        }
      }
      // make sure we can sanitize all pages for our premium users!
      if (uType && URL.indexOf("user=") == -1 && URL.indexOf("quickfolders.org") > 0) {
        // remove #NAMED anchors
        let x = URL.indexOf("#"),
          anchor = "";
        if (x > 0) {
          anchor = URL.substr(x);
          URL = URL.substr(0, x);
        }
        if (URL.indexOf("?") == -1) {
          URL = URL + "?user=" + uType + anchor;
        } else {
          URL = URL + "&user=" + uType + anchor;
        }
      }
    } catch {;}
    return URL;
  },

  // use this to follow a href that did not trigger the browser to open (from a XUL file)
  openLinkInBrowser: function (evt, linkURI) {
    if (QuickFolders.Preferences.isDebug) {
      // eslint-disable-next-line no-debugger
      debugger;
    }
    QuickFolders.Util.notifyTools.notifyBackground({
      func: "openBrowserLink",
      url: linkURI,
    });

    evt?.stopPropagation();
    return;
  },

  openURL: async function (URL, evt = null) {
    // workaround for a bug in TB3 that causes href's not be followed anymore.
    if ((await QuickFolders.Util.openURLInTab.call(QuickFolders.Util, URL)) && evt) {
      if (evt.preventDefault) {
        evt.preventDefault();
      }
      if (evt.stopPropagation) {
        evt.stopPropagation();
      }
    }
  },

  openURLInTab: async function (URL) {
    try {
      URL = QuickFolders.Util.makeUriPremium(URL);

      // use API. Look Ma, no tabmail!
      // getBaseURI to check if we already opened the page and need to
      // jump to a different anchor.
      await QuickFolders.Util.notifyTools.notifyBackground({
        func: "openLinkInTab",
        URL: URL,
        baseURI: QuickFolders.Util.getBaseURI(URL),
      });
      return true;
    } catch (e) {
      QuickFolders.Util.logException("openURLInTab(" + URL + ")", e);
      return false;
    }
  },

  getBundleString: function (id, substitions = []) {
    // moved from local copies in various modules.
    // [mx-l10n]
    var { ExtensionParent } = ChromeUtils.importESModule(
      "resource://gre/modules/ExtensionParent.sys.mjs",
    );
    let extension = ExtensionParent.GlobalManager.getExtension("quickfolders@curious.be");
    let localized = extension.localeData.localizeMessage(id, substitions);

    let s = "";
    if (localized) {
      s = localized;
    } else {
      s = "n/a";
      this.logToConsole("Could not retrieve bundle string: " + id + "");
    }
    return s;
  },

  localize: function (window, buttons = null) {
    Services.scriptloader.loadSubScriptWithOptions(
      QuickFolders.Util.extension.rootURI.resolve("chrome/content/i18n.js"),
      {
        target: window,
        allowUnsafeURL: true,
      }
    );

    window.i18n.updateDocument({ extension: QuickFolders.Util.extension });
    if (buttons) {
      let dialog = document.getElementsByTagName("dialog")[0];
      for (let [name, label] of Object.entries(buttons)) {
        // window.document.documentElement
        dialog.getButton(name).label =
          QuickFolders.Util.extension.localeData.localizeMessage(label); // apply
      }
    }
  },

  getFolderTooltip: function (folder, btnLabel) {
    // tooltip - see also Attributes section of
    // https://developer.mozilla.org/en/XPCOM_Interface_Reference/nsIMsgFolder#getUriForMsg.28.29
    // and docs for nsIMsgIncomingServer
    const getPref = (arg) => {
      return QuickFolders.Preferences.getBoolPref("tooltips." + arg);
    };
    const sVirtual =
      folder && folder.flags & this.FolderFlags.MSG_FOLDER_FLAG_VIRTUAL ? " (virtual)" : "";
    let baseFolder = "",
      srvName = "",
      tooltip = "",
      folderName = "",
      flags = "";
    if (!folder) {
      if (btnLabel) {
        return "No Folder for [" + btnLabel + "] - try the 'Remove Invalid Tabs' command.";
      }
      return "Missing Folder - try the 'Remove Invalid Tabs' command.";
    }

    try {
      folderName = folder.name;
    } catch (ex) {
      folderName = "no name?";
      this.logException("No folder.name for folder:" + folder.toString() + "!", ex);
    }

    try {
      try {
        let srv = folder.server;
        if (getPref("serverName")) {
          if (srv) {
            try {
              srvName = " [" + srv.hostName + "]";
            } catch {;}
          }
        }
      } catch (ex) {
        this.logException("No folder.server for folder:" + folderName + "!", ex);
      }

      if (getPref("baseFolder")) {
        try {
          if (folder.rootFolder) {
            try {
              baseFolder = " - " + folder.rootFolder.name;
            } catch {;}
          } else {
            this.logDebug("getFolderTooltip() - No rootFolder on: " + folderName + "!");
          }
        } catch {
          this.logDebug("getFolderTooltip() - No rootFolder on: " + folderName + "!");
        }
      }

      if (getPref("msgFolderFlags")) {
        flags = " 0x" + folder.flags.toString(16);
      }

      if (getPref("parentFolder")) {
        let parent = folder.parent;
        if (parent && !parent.isServer) {
          tooltip += parent.name + " » ";
        }
      }
    } catch {
      // outer try for "foreign" objects, such as localfolders
      this.logDebug("could not retrieve tooltip data for a folder");
    }

    tooltip += folderName + baseFolder + srvName + flags;
    tooltip += getPref("virtualFlag") ? sVirtual : "";

    return tooltip;
  },

  // get the parent button of a popup menu, in order to get its attributes:
  // - folder
  // - label
  getPopupNode: function (callerThis) {
    if (callerThis?.ownerDocument?.popupNode != null && callerThis?.ownerDocument?.folder) {
      return callerThis?.ownerDocument?.popupNode;
    }
    if (callerThis.parentNode.triggerNode != null) {
      return callerThis.parentNode.triggerNode;
    } else {
      let theParent = callerThis.parentNode;
      while (theParent != null && theParent.tagName != "toolbarbutton") {
        theParent = theParent.parentNode;
      }
      return theParent;
    }
  },

  aboutHost: async function aboutHost() {
    const util = QuickFolders.Util;
    let txt =
      `App: ${util.Application} ${util.ApplicationVersion}\n` +
      `PlatformVersion: ${util.PlatformVersion}\n` +
      `name: ${util.ApplicationName}`;
    util.logToConsole(txt);
  },

  // helper function for css value entries - strips off rule part and semicolon (end)
  sanitizeCSSvalue: function sanitizeCSSvalue(val) {
    let colon = val.indexOf(":");
    if (colon >= 0) {
      val = val.substr(colon + 1);
    }
    let semicolon = val.indexOf(";");
    if (semicolon > 0) {
      val = val.substr(0, semicolon);
    }
    val = val.trim ? val.trim() : val;
    return val;
  },

  doesMailFolderExist: function checkExists(msgFolder) {
    const FLAGS = QuickFolders.Util.FolderFlags;
    if (!msgFolder) {
      return false;
    }
    if (!msgFolder.filePath) {
      QuickFolders.Util.logDebug(
        "doesMailFolderExist() msgFolder.filePath missing! - returning false",
      );
      return false;
    }
    if (msgFolder.flags & FLAGS.MSG_FOLDER_FLAG_NEWSGROUP) {
      return true; // we do not validate nntp folders
    }
    if (msgFolder.filePath.exists()) {
      return true;
    } else {
      // jcranmer's method. Just check for the parent, and we are done.
      // empty folder:
      let p = msgFolder.parent;
      if (!p) {
        console.log("Invalid folder? No parent folder found:", msgFolder);
        return false;
      }
      if (p.flags & FLAGS.MSG_FOLDER_FLAG_TRASH) {
        console.log(
          `Invalid tab: the folder ${
            msgFolder.prettyName || msgFolder.localizedName
          } has been deleted and is currently in the Trash folder.`,
          msgFolder,
        );
        return false; // empty folder, in trash
      }
      return true; // msgFolder.parent != null;
    }
  },

  doesMailUriExist: function checkUriExists(URI) {
    let f = QuickFolders.Model.getMsgFolderFromUri(URI);
    return f && f.parent ? true : false;
  },

  // open an email in a new tab
  openMessageTabFromUri: function (messageUri) {
    try {
      const newTab = tabmail.openTab("mailMessageTab", {
        messageURI: messageUri,
        background: true, // [issue 507] a thunderbird bug? [bug 1939577]
      });
      if (newTab) {
        // this.panelContainer.selectedPanel = tab.panel;
        // tabmail.switchToTab(0);
        tabmail.switchToTab(tabmail.tabInfo[tabmail.tabInfo.length - 1]);
      }
    } catch (ex) {
      QuickFolders.Util.logException(`Couldn't reopen tab with message: ${messageUri}`, ex);
      return false;
    }
    return true;
  },

  loadPlatformStylesheet: function (_win) {
    const util = QuickFolders.Util;
    util.logDebug("Loading platform styles for " + util.HostSystem + "…");
    let path = "";
    switch (util.HostSystem) {
      case "linux":
        ((path = "chrome://quickfolders/content/skin/unix/qf-platform.css"),
          "QuickFolderPlatformStyles");
        break;
      case "winnt":
        ((path = "chrome://quickfolders/content/skin/win/qf-platform.css"),
          "QuickFolderPlatformStyles");
        break;
      case "darwin":
        ((path = "chrome://quickfolders/content/skin/mac/qf-platform.css"),
          "QuickFolderPlatformStyles");
        break;
    }

    setTimeout(function () {
      // note - in a single message window  - messageWindow.xhtml
      let newCSS = Services.wm.getMostRecentWindow("mail:3pane").QuickFolders.WL.injectCSS(path);
      newCSS.setAttribute("title", "QuickFolderPlatformStyles");
    }, 150);
  },

  writeClipboardText: async function (text) {
    try {
      const result = await QuickFolders.Util.notifyTools.notifyBackground({
        func: "writeClipboardText",
        text,
      });
      if (!result?.ok) {
        throw new Error(result?.error || "Clipboard write failed.");
      }
      return true;
    } catch (error) {
      QuickFolders.Util.logException("Could not copy text to clipboard", error);
      Services.prompt.alert(null, "QuickFolders", error.message || String(error));
      return false;
    }
  },

  alertButtonNoFolder: async function (button) {
    let detail = "";
    if (button) {
      let el = QuickFolders.Model.selectedFolders.find(
        (e) => e.uri == button.getAttribute("folderURI"),
      );
      if (el) {
        detail = `QuickFolders Tab: [${el.name}]\n` + `account: ${el.account}\n` + `URI: ${el.uri}`;
        if (await QuickFolders.Util.writeClipboardText("Invalid Tab:\n" + detail)) {
          detail +=
            "\nDebug information was copied to clipboard. If you have many invalid tabs, this information will be helpful to support.";
        }
      } else {
        detail = "button.folderURI = " + button.getAttribute("folderURI");
      }
    } else {
      detail = button.toString();
    }
    alert("This tab points to an invalid folder.\n" + detail);
  },

  getAnonymousNodes(doc, el) {
    let aN = [];
    for (let i = el.childNodes.length - 1; i > 0; i--) {
      let c = el.childNodes[i];
      if (!c.getAttribute("id") && !c.getAttribute("name")) {
        aN.push(c);
      }
    }
    return aN;
  },

  // helper function to get a name from an uri that has no folder
  getNameFromURI: function getNameFromURI(uri) {
    if (!uri) {
      return "no uri";
    }
    const ellipsis = "\u2026".toString();
    let slash = uri.lastIndexOf("/");
    return slash > 0 ? ellipsis + uri.substr(slash) : ellipsis + uri.substr(-16);
  },

  // moved from FilterList!
  validateFilterTargets: function (sourceURI, targetURI) {
    // fix any filters that might still point to the moved folder.
    // 1. nsIMsgAccountManager  loop through list of servers
    try {
      const Ci = Components.interfaces,
        util = QuickFolders.Util;
      let Accounts = util.Accounts;
      for (let a = 0; a < Accounts.length; a++) {
        let account = Accounts[a];
        if (account.incomingServer && account.incomingServer.canHaveFilters) {
          let srv = account.incomingServer.QueryInterface(Ci.nsIMsgIncomingServer);
          QuickFolders.Util.logDebugOptional(
            "filters",
            "checking account for filter changes: " + srv.prettyName,
          );
          // 2. getFilterList
          let filterList = srv.getFilterList(msgWindow).QueryInterface(Ci.nsIMsgFilterList);
          // 3. use  nsIMsgFilterList.matchOrChangeFilterTarget(oldUri, newUri, false)
          if (filterList) {
            filterList.matchOrChangeFilterTarget(sourceURI, targetURI, false);
          }
        }
      }
    } catch (ex) {
      QuickFolders.Util.logException("Exception in QuickFolders.Util.validateFilterTargets ", ex);
    }
  },

  showVersionHistory: function () {
    const util = QuickFolders.Util;
    let version = util.VersionSanitized;
    util.openURLInTab(util.makeUriPremium("https://quickfolders.org/version.html") + "#" + version);
  },

  // All following code was added a shim Objects in earlier versions to be backwards compatible
  FirstRun: {
    init: async function () {
      const util = QuickFolders.Util,
        preferences = QuickFolders.Preferences;
      // make sure the settings cache can be read / written to:
      await preferences.ensureReady();
      let prev = -1,
        firstrun = true,
        showFirsts = true,
        debugFirstRun = false;
        // prefBranchString = "extensions.quickfolders.",
        // ssPrefs = Services.prefs.getBranch(prefBranchString); // nsIPrefService

      try {
        debugFirstRun = Boolean(preferences.getBoolPref("debug.firstrun"));
      } catch {
        debugFirstRun = false;
      }

      util.logDebugOptional("firstrun", "QuickFolders.Util.FirstRun.init()");
      let current = util.Version;
      util.logDebug("Current QuickFolders Version: " + current);

      try {
        util.logDebugOptional("firstrun", "try to get setting: getStringPref(version)");
        try {
          prev = preferences.getStringPref("version");
        } catch (ex) {
          prev = "?";
          util.logDebugOptional("firstrun", "Could not determine previous version - " + ex);
        }

        util.logDebugOptional("firstrun", "try to get setting: getBoolPref(firstrun)");
        try {
          firstrun = preferences.getBoolPref("firstrun");
        } catch {
          firstrun = true;
        }

        // enablefirstruns=false - allows start pages to be turned off for partners
        util.logDebugOptional("firstrun", "try to get setting: getBoolPref(enablefirstruns)");
        try {
          showFirsts = preferences.getBoolPref("enablefirstruns");
        } catch {
          showFirsts = true;
        }

        util.logDebugOptional(
          "firstrun",
          "Settings retrieved:\n" +
            `previous version=${prev}\n` +
            `current version=${current}\n` +
            `firstrun=${firstrun}\n` +
            `showfirstruns=${showFirsts}` +
            `debugFirstRun=${debugFirstRun}`,
        );
      } catch (e) {
        util.alert(
          `QuickFolders exception in QuickFolders-util.js: ${e.message} \n\n` +
            `current: ${current}\n` +
            `prev: ${prev}\n` +
            `firstrun: ${firstrun}\n` +
            `showFirstRuns: ${showFirsts}\n` +
            `debugFirstRun: ${debugFirstRun}`,
        );
      } finally {
        util.logDebugOptional("firstrun", "finally - firstrun=" + firstrun);
        let suppressVersionScreen = false;

        // AG if this is a pre-release, cut off everything from "pre" on... e.g. 1.9pre11 => 1.9
        const pureVersion = util.VersionSanitized;
        util.logDebugOptional("firstrun", "finally - pureVersion=" + pureVersion);

        // STORE CURRENT VERSION NUMBER!
        if (prev != pureVersion && current != "?") {
          util.logDebugOptional("firstrun", "Store current version " + current);
          await preferences.setStringPref("version", pureVersion); // store sanitized version! (no more alert on pre-Releases + betas!)
        } else {
          util.logDebugOptional(
            "firstrun",
            `Can't store current version: ${current}\n` +
              `previous: ${prev.toString()}\n` +
              `current!='?' = ${(current != "?").toString()}\n` +
              `prev!=current = ${(prev != current).toString()}`,
          );
        }
        // NOTE: showfirst-check is INSIDE both code-blocks, because prefs need to be set no matter what.
        if (firstrun) {
          // FIRST TIME INSTALL
          util.logDebugOptional("firstrun", "set firstrun=false");
          await preferences.setBoolPref("firstrun", false);

          if (showFirsts) {
            // on very first run, we go to the index page - welcome blablabla
            util.logDebugOptional("firstrun", "setTimeout for content tab (index.html)");
            window.setTimeout(function () {
              util.openURLInTab("https://quickfolders.org/index.html");
            }, 1500);
          }
        } else {
          let isPremiumLicense = util.hasValidLicense() || QuickFolders.Util.licenseInfo.isExpired,
            versionPage =
              util.makeUriPremium("https://quickfolders.org/version.html") + "#" + pureVersion;
          // UPDATE CASE
          // this section does not get loaded if it's a fresh install.
          suppressVersionScreen = preferences.getBoolPrefSilent(
            "hideVersionOnUpdate"
          );

          // SILENT UPDATES
          // Check for Maintenance updates (no donation screen when updating to 3.12.1, 3.12.2, etc.)
          // then set suppressVersionScreen = true;
          if (isPremiumLicense) {
            util.logDebugOptional("firstrun", "has premium license.");
          }

          if (prev != pureVersion) {
            util.logDebugOptional("firstrun", "prev!=current -> upgrade case.");
            // upgrade case!!
            let sUpgradeMessage =
              util.getBundleString(
                "qfAlertUpgradeSuccess",
                "QuickFolders was successfully upgraded to version:",
              ) +
              " " +
              current;

            if (showFirsts) {
              // version is different => upgrade (or conceivably downgrade)
              // DONATION PAGE - REMOVED
              // VERSION HISTORY PAGE
              // display version history - disable by right-clicking label above show history panel
              if (!suppressVersionScreen) {
                util.logDebugOptional("firstrun", "open tab for version history, QF " + current);
                window.setTimeout(function () {
                  util.openURLInTab(versionPage);
                }, 2200);
              }
            }

            window.setTimeout(function () {
              util.slideAlert("QuickFolders", sUpgradeMessage);
            }, 1000);
          }
        }
        util.logDebugOptional("firstrun", "finally { } ends.");
      } // end finally
    },
  }, // QuickFolders.Util.FirstRun

  iterateFolders: function folderIterator(folders, findItem, fnPayload) {
    const util = QuickFolders.Util;
    let found = false;
    // old style iterator (Postbox) - avoid in Thunderbird to avoid warning
    for (let folder of folders) {
      if (folder == findItem) {
        found = true;
        util.logDebugOptional(
          "events",
          "iterateFolders()\nfor..of - found the item and calling payload function(null, folder): " +
            (folder.prettyName || folder.localizedName),
        );
        fnPayload(null, folder);
        break;
      }
    }
    return found;
  }, // QuickFolders.Util.iterateFolders

  sleepBlocking: function (ms) {
    const end = Date.now() + Math.min(ms, 20); // don't allow more than 20ms
    while (Date.now() < end) {
      // Keep the CPU busy for the specified time (ms)
    }
  },

  sleepNonBlocking: function (ms) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  },

  sleepIdle: function (ms) {
    return new Promise((resolve) => {
      requestIdleCallback(() => {
        setTimeout(resolve, ms);
      });
    });
  },

  // iterate all folders
  // writable - if this is set, exclude folders that do not accept mail from move/copy (e.g. newsgroups)
  // isQuickJumpOrMove - if this is set we do a quickMove / quickJumpor quickCopy, which may return a restricted set of folders
  // function* : using a generator instead of building an array which will support lazy eval.
  allFoldersIterator: async function* (writable, isQuickJumpOrMove = false, abortSignal = null) {
    const acctMgr = MailServices.accounts, // FoldersArray,
      util = QuickFolders.Util,
      quickMoveSettings = QuickFolders.quickMove.Settings;
    let isLockedInAccount = quickMoveSettings.isLockInAccount,
      currentFolder,
      allFolders,
      currentServer = 0,
      keyDelay = 0,
      count = 0;
    if (QuickFolders.Preferences.isDebugOption("interface.findFolder")) {
      keyDelay = QuickFolders.Preferences.getIntPref("debug.interface.findFolder.keyDelay"); // 10ms should do it
    }

    if (isQuickJumpOrMove) {
      currentFolder = util.CurrentFolder;
      if (!currentFolder) {
        // [issue 136] search result list has no current folder!
        isLockedInAccount = false;
      } else {
        currentServer = currentFolder.server ? currentFolder.server.key : null;
      }
      quickMoveSettings.loadExclusions(); // prepare list of servers to omit
    }

    if (!acctMgr.allFolders) {
      // should exist in all modern builds of Tb
      util.logToConsole("Error: allFolders missing in MailServices.accounts!");
      return [];
    }

    // FoldersArray = [];
    allFolders = acctMgr.allFolders;
    let fCount = 0;
    for (let aFolder of allFolders) {
      fCount++;
      if (abortSignal?.aborted) {
        util.logDebugOptional(
          "interface.findFolder",
          `Util.allFoldersIterator() aborted due to keystroke after ${fCount} folders`,
        );
        return; // Stop iteration if aborted
      }

      count++;
      // only if AbortController is set up: Simulate some delay (per keystroke)
      if (abortSignal && keyDelay && count % 10 === 0) {
        util.logHighlight(`Test: delay ${keyDelay * 10} ms after ${count} items`, {
          color: "rgb(27, 63, 8)",
          background: "rgb(139, 224, 97)",
        });
        await util.sleepIdle(keyDelay * 10);
      }

      // filter out non-fileable folders (newsgroups...)
      if (
        writable &&
        (!aFolder.canFileMessages ||
          aFolder.flags & util.FolderFlags.MSG_FOLDER_FLAG_NEWSGROUP ||
          aFolder.flags & util.FolderFlags.MSG_FOLDER_FLAG_NEWSHOST)
      ) {
        continue;
      }
      if (isQuickJumpOrMove) {
        if (isLockedInAccount && aFolder.server && aFolder.server.key != currentServer) {
          continue;
        }
        if (quickMoveSettings.excludedIds.length) {
          // exclude account
          if (quickMoveSettings.excludedIds.includes(aFolder.server.key)) {
            continue;
          }
        }
      }
      // FoldersArray.push(aFolder);
      yield aFolder; // returns iterable
    }
  },

  // find next unread folder
  getNextUnreadFolder: async function (currentFolder) {
    const util = QuickFolders.Util,
      unwantedFolders =
        util.FolderFlags.MSG_FOLDER_FLAG_DRAFTS | // skip drafts
        util.FolderFlags.MSG_FOLDER_FLAG_TRASH | // skip trash
        util.FolderFlags.MSG_FOLDER_FLAG_QUEUE | // skip queue
        util.FolderFlags.MSG_FOLDER_FLAG_JUNK; // skip spam
    let found = false,
      isUnread = false,
      lastFolder,
      firstUnread = null,
      folder; // remember this one for turnaround!
    // progress the folder variable to the next sibling
    // if no next sibling available to next sibling of parent folder (recursive)
    // question: should own child folders also be included?

    // Step 1: Build a map to store server identifiers
    const accountMap = new Map();
    let serverIdCounter = 1;

    function getServerUri(f) {
      // Extract the server part (e.g., "imap://example.com")
      const match = f.URI.match(/^([a-zA-Z]+:\/\/[^/]+)/);
      return match ? match[0] : "";
    }

    // Step 2: Recursive function to build the path based on prettyName
    function buildPath(folder) {
      // Base case: if the folder has no parent, return its own prettyName
      const name = folder.prettyName || folder.localizedName;
      if (!folder.parent) {
        return name;
      }

      // Recursively build the path from parent folder + / + prettyName
      return buildPath(folder.parent) + "/" + name;
    }

    util.logDebug("iterating all folders");

    // Step 3: Build the list of folders, respecting unread mail filter and account map
    const allFolders = [];
    let sortedFolders;
    for await (let folder of util.allFoldersIterator(false)) {
      if (folder != currentFolder) {
        // we must always include current folder even if it is unread!
        // Only consider folders with unread mails
        if (folder.flags & unwantedFolders) {
          continue;
        }
        if (!folder.getNumUnread(false)) {
          continue;
        }
      }
      allFolders.push(folder);

      // Step 4: Assign a unique identifier for each server if not already assigned
      const serverUri = getServerUri(folder); // Extract the server part (e.g., "imap://example.com")
      if (!accountMap.has(serverUri)) {
        accountMap.set(serverUri, `id${String(serverIdCounter).padStart(3, "0")}`);
        serverIdCounter++;
      }
    }

    if (QuickFolders.Preferences.getBoolPref("premium.skipUnreadFolder.sort")) {
      // [issue 513] follow lexical order while skipping
      if (QuickFolders.Preferences.isDebug) {
        util.logDebug(
          "Unread folders + account map",
          allFolders.map(
            (a) =>
              (a.parent.prettyName || a.parent.localizedName) +
              "/" +
              (a.prettyName || a.localizedName) +
              (a === currentFolder ? " [current]" : ""),
          ),
          Array.from(accountMap.entries()).map((a) => `${a[1]} : ${a[0]}`),
        );
      }

      // Step 5: Build a new "full path" for sorting, using prettyName and server identifier
      const folderPaths = allFolders.map((folder) => {
        const serverUri = getServerUri(folder); // Extract the server part
        const serverId = accountMap.get(serverUri); // Get the server identifier
        const relativePath = buildPath(folder); // Get the path from prettyName

        // Combine the server identifier with the folder's relative path for sorting
        const fullPath = `${serverId}/${relativePath}`;

        return { folder, fullPath };
      });

      // Step 6: Sort the folders by their full path (which includes the server ID)
      folderPaths.sort((a, b) => {
        // Split both full paths into components
        const pathA = a.fullPath.split("/");
        const pathB = b.fullPath.split("/");

        // Compare each component of the paths using localCompare
        for (let i = 0; i < Math.max(pathA.length, pathB.length); i++) {
          const componentA = pathA[i] || ""; // Use empty string for undefined components
          const componentB = pathB[i] || "";
          // Use localCompare to compare the components lexicographically
          const comparison = componentA.localeCompare(componentB, undefined, {
            sensitivity: "base",
          });
          if (comparison !== 0) {
            return comparison; // Return the result of the comparison
          }
        }
        // If the paths are identical, return 0 (they are equal)
        return 0;
      });

      util.logDebug("Map of sorted paths: ", folderPaths);
      // Step 7: Extract the sorted folders from the result
      sortedFolders = folderPaths.map((item) => item.folder);
    } else {
      // don't sort
      sortedFolders = allFolders;
    }

    for (folder of sortedFolders) {
      if (!found && !firstUnread) {
        // get first unread folder (before current folder)
        if (folder.getNumUnread(false) && !(folder.flags & unwantedFolders)) {
          firstUnread = folder; // remember the first unread folder before we hit current folder
          util.logDebugOptional(
            "navigation",
            "first unread folder: " + (firstUnread.prettyName || firstUnread.localizedName),
          );
        }
      }
      if (found) {
        // after current folder: unread folders only
        if (folder.getNumUnread(false) && !(folder.flags & unwantedFolders)) {
          isUnread = true;
          util.logDebugOptional(
            "navigation",
            "Arrived in next unread after found current: " +
              (folder.prettyName || folder.localizedName),
          );
          break; // if we have skipped the folder in the iterator and it has unread items we are in the next unread folder
        }
      }
      if (folder.URI === currentFolder.URI) {
        util.logDebugOptional("navigation", "Arrived in current folder. ");
        found = true; // found current folder
      }
      lastFolder = folder;
    }
    if (!isUnread) {
      if (firstUnread && firstUnread != currentFolder) {
        util.logDebugOptional("navigation", "no folder found. ");
        return firstUnread;
      }
      util.logDebug(
        "Could not find another unread folder after:" + lastFolder
          ? lastFolder.URI
          : currentFolder.URI,
      );
      return currentFolder;
    }
    return folder;
  },

  generateMRUlist: function () {
    const util = QuickFolders.Util,
      prefs = QuickFolders.Preferences,
      isDebugPerformance = prefs.isDebugOption("performance"),
      MAXRECENT = QuickFolders.Preferences.getIntPref("recentfolders.itemCount");

    let items = [];

    util.logDebugOptional("interface,recentFolders", "generateMRUlist()");
    try {
      // tb102 do the work
      if (isDebugPerformance) {
        util.stopWatch("start", "getMostRecentFolders");
      }
      // see  _populateSpecialSubmenu() at
      // https://searchfox.org/comm-esr102/source/mailnews/base/content/folder-menupopup.js#560
      // this isn't called every time, so Tb does use a cached menu

      let recentFolders = FolderUtils.getMostRecentFolders(
        MailServices.accounts.allFolders,
        MAXRECENT,
        "MRUTime",
      );

      items = recentFolders;
    } catch (ex) {
      util.logException("Exception during generateMRUlist: ", ex);
      return null;
    }

    return items;
  },

  iterateDictionary: function iterateKeys(dictionary, iterateFunction) {
    for (let [key, value] of dictionary.items) {
      iterateFunction(key, value);
    }
  },

  iterateDictionaryObject: function iterateKeysO(dictionary, iterateFunction, obj) {
    for (let [key, value] of dictionary.items) {
      iterateFunction(key, value, obj);
    }
  },

  allFoldersMatch: async function (
    isFiling,
    isParentMatch,
    parentString,
    maxParentLevel,
    parents,
    addMatchingFolder,
    matches,
    abortSignal,
  ) {
    const util = QuickFolders.Util;
    util.logDebugOptional(
      "interface.findFolder",
      `allFoldersMatch(isFiling:${isFiling}, parentString:${parentString}, maxParentLevel:${maxParentLevel})`,
    );
    try {
      for await (let folder of util.allFoldersIterator(isFiling, true, abortSignal)) {
        if (abortSignal?.aborted) {
          util.logDebugOptional(
            "interface.findFolder",
            "Util.allFoldersMatch() aborted due to keystroke",
          );
          return; // Stop iteration if aborted
        }
        if (!isParentMatch(folder, parentString, maxParentLevel, parents)) {
          continue;
        }
        addMatchingFolder(matches, folder);
      }
    } catch(ex) {
      if (ex.name === "AbortError") {
        util.logDebugOptional("interface.findFolder", "Iterator aborted via exception");
        return;
      }      
      util.logException("Exception in allFoldersMatch: ", ex);
    }
  },

  // refactored from async Task with help of @freaktechnik
  getOrCreateFolder: async function (aUrl, aFlags, parentFolder) {
    const Ci = Components.interfaces,
      Cr = Components.results,
      util = QuickFolders.Util,
      prefs = QuickFolders.Preferences,
      isDebug = prefs.isDebugOption("getOrCreateFolder");
    let folder = null;
    function logDebug(text) {
      if (isDebug) {
        util.logDebugOptional("getOrCreateFolder", text);
      }
    }

    logDebug("getOrCreateFolder (" + aUrl + ", " + aFlags + ")");
    let fls = MailServices.folderLookup; // nsIFolderLookupService
    if (fls) {
      folder = fls.getOrCreateFolderForURL(aUrl);
    }

    logDebug("folderForURL: ", folder);
    // Now try to ask the server if it has the folder. This will force folder
    // discovery, so if the folder exists, its properties will be properly
    // fleshed out if it didn't exist. This also catches folders on servers
    // that don't exist.
    try {
      let sF = parentFolder || folder; // for getting server folder, let's use parent
      folder = sF.server.getMsgFolderFromURI(folder, aUrl);
    } catch (ex) {
      util.logException("getMsgFolderFromURI ", ex);
      throw Cr.NS_ERROR_INVALID_ARG;
    }

    // We explicitly do not want to permit root folders here. The purpose of
    // ensuring creation in this manner is to be able to query or manipulate
    // messages in the folder, and root folders don't have that property.
    if (folder.rootFolder == folder) {
      logDebug("root folder, not allowed");
      throw Cr.NS_ERROR_INVALID_ARG;
    }

    // Now set the folder flags if we need to.
    if (aFlags) {
      folder.setFlag(aFlags);
    }

    // If we are not a valid folder, we need to create the storage to validate
    // the existence of the folder. Unfortunately, the creation code is
    // sometimes synchronous and sometimes asynchronous, so handle that.
    if (folder.parent == null) {
      // Async folder creation is assumed to always succeed even if it exists.
      // Presumably, the same could apply for local message folders.
      let isAsync = folder.server.protocolInfo.foldersCreatedAsync,
        needToCreate = isAsync || !folder.filePath.exists();

      logDebug("no folder parent. needToCreate = " + needToCreate + " async = " + isAsync);

      if (needToCreate) {
        const deferred = new Promise((resolve, reject) => {
          const listener = {
            OnStartRunningUrl(_url) {},
            OnStopRunningUrl(_url, aExitCode) {
              if (isDebug) {
                // eslint-disable-next-line no-debugger
                debugger;
              }
              if (aExitCode == Cr.NS_OK) {
                resolve();
              } else {
                const { ImapUtils } = ChromeUtils.importESModule("resource:///modules/ImapUtils.sys.mjs");
                const hexCode = `0x${aExitCode.toString(16).toUpperCase()}`;
                let txtDetail = hexCode;
                if (aExitCode == ImapUtils.NS_MSG_ERROR_IMAP_COMMAND_FAILED) {
                  txtDetail += " (NS_MSG_ERROR_IMAP_COMMAND_FAILED)";
                }
                console.log(`folder.createStorageIfMissing() was rejected with\n${txtDetail}`);
                reject(aExitCode);
              }
            },
            QueryInterface: ChromeUtils.generateQI([Ci.nsIUrlListener]),
          };

          // If any error happens, it will throw--causing the outer promise to
          // reject.
          logDebug("folder.createStorageIfMissing()...");
          folder.createStorageIfMissing(isAsync ? listener : null);
          if (!isAsync || !needToCreate) {
            resolve();
          }
        });
        await deferred;
      }
    }

    // Finally, we have a valid folder. Return it.
    return folder;
  },

  compareVersions: function (a, b) {
    var i, diff;
    var regExStrip0 = /(\.0+)+$/;
    b = b.toString();
    var segmentsA = a.replace(regExStrip0, "").split(".");
    var segmentsB = b.replace(regExStrip0, "").split(".");
    var l = Math.min(segmentsA.length, segmentsB.length);

    for (i = 0; i < l; i++) {
      diff = parseInt(segmentsA[i], 10) - parseInt(segmentsB[i], 10);
      if (diff) {
        return diff;
      }
    }
    return segmentsA.length - segmentsB.length;
  },

  setMidnightTimer: function () {
    let today = new Date(),
      tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
      timeToMidnight = tomorrow - today;
    setTimeout(() => {
      QuickFolders.Util.licenseInfo.isLicenseViewed = false;
      QuickFolders.Util.notifyTools.notifyBackground({ func: "updateLicenseTimer" });
      QuickFolders.Util.setMidnightTimer();
    }, timeToMidnight);
  },

  folderFlagFromName: function (folderName) {
    const Ci = Components.interfaces,
      folderTypes = [
        { flag: Ci.nsMsgFolderFlags.Inbox, name: "Inbox" },
        { flag: Ci.nsMsgFolderFlags.Drafts, name: "Drafts" },
        { flag: Ci.nsMsgFolderFlags.Templates, name: "Templates" },
        { flag: Ci.nsMsgFolderFlags.SentMail, name: "Sent" },
        { flag: Ci.nsMsgFolderFlags.Archive, name: "Archives" },
        { flag: Ci.nsMsgFolderFlags.Junk, name: "Junk" },
        { flag: Ci.nsMsgFolderFlags.Trash, name: "Trash" },
      ];
    if (!folderName) {
      return null;
    }
    let folderType = folderTypes.find((el) => el.name == folderName);
    return folderType ? folderType.flag : null;
  },

  isFolderUnified: function (f) {
    if (!f || !f.URI) {
      return false;
    }
    return f.URI.startsWith("mailbox://nobody@smart%20mailboxes/");
  },

  getFileInitArg: function (win) {
    // [bug 1882701] nsIFilePicker.init() first parameter changed from Tb125
    if (!win) {
      return null;
    }
    if (this.versionGreaterOrEqual(this.ApplicationVersion, "125")) {
      return win.browsingContext;
    }
    return win;
  },

  sanitizeHTML: function (htmlString) {
    const Cc = Components.classes;
    const Ci = Components.interfaces;
    if (!htmlString) {
      return "";
    }
    const parserUtils = Cc["@mozilla.org/parserutils;1"].getService(Ci.nsIParserUtils);

    const sanitizedHTML = parserUtils.sanitize(
      htmlString,
      parserUtils.SanitizerAllowStyle | parserUtils.SanitizerAllowImages,
    );

    return sanitizedHTML;
  },

  insertHtmlSafely: function (container, html) {
    if (!container || !html) {
      return;
    }
    // Function to recursively sanitize nodes
    // see also DOMpurify
    const sanitizeNode = (node) => {
      if (node.nodeType !== 1) {
        return node;
      } // Only ELEMENT_NODE

      // Remove <script> tags
      if (node.tagName.toLowerCase() === "script") {
        return null;
      }

      // Define dangerous inline event attributes
      const dangerousAttrs = [
        "onclick",
        "onchange",
        "oninput",
        "onmouseover",
        "onload",
        "onerror",
        "onfocus",
        "onblur",
        "onmousedown",
        "onmouseup",
        "onmouseenter",
        "onmouseleave",
      ];

      [...node.attributes].forEach((attr) => {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim().toLowerCase();

        // Remove if attribute is dangerous or contains javascript:
        if (dangerousAttrs.includes(name) || value.startsWith("javascript:")) {
          node.removeAttribute(attr.name);
        }
      });

      // Recursively sanitize child nodes
      Array.from(node.childNodes).forEach((child) => {
        const sanitized = sanitizeNode(child);
        if (!sanitized) {
          child.remove();
        }
      });

      return node;
    };

    // Create a detached document fragment
    const ownerDoc = container.ownerDocument;
    const frag = ownerDoc.createDocumentFragment();

    if (typeof html == "object" && html.nodeType) {
      // html is a Node → move its child nodes
      while (html.firstChild) {
        frag.appendChild(html.firstChild);
      }
      container.appendChild(frag);
      return true;
    }
    if (typeof html != "string") {
      return false;
    }
    // do what DOMpurify does - remove inline event handlers ("onclick" etc and script tags)

    // Parse the HTML string into a temporary document
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    // Sanitize all children of body and move to fragment
    for (const node of Array.from(doc.body.childNodes)) {
      const sanitized = sanitizeNode(node);
      if (!sanitized) {
        continue;
      }
      frag.appendChild(sanitized);
    }

    // Append fragment to the container
    container.appendChild(frag);

    // Move <head> child nodes into the container's document <head>
    if (doc.head && container.ownerDocument.head) {
      for (const node of Array.from(doc.head.childNodes)) {
        const sanitized = sanitizeNode(node);
        if (!sanitized) {
          continue;
        }
        container.ownerDocument.head.appendChild(sanitized);
      }
    }
    return true;
  },

  /**
   * Extracts the last color stop from a CSS gradient.
   *
   * @param {HTMLElement|CSSStyleDeclaration} elementOrStyle - The DOM element or computed style to inspect.
   * @param {string} [fallbackColor=""] - Optional. Used if no gradient is found; defaults to empty string.
   * @returns {string} The last color stop in the gradient, or the fallback color if none found.
   *   (e.g., "rgb(...)", "rgba(...)", "#FFF", "#AA11BBCC").
   *   Returns fallbackColor or empty string if no gradient or color stop could be determined.
   *
   * @example
   * // Using a DOM element
   * const el = document.querySelector(".my-tab");
   * const color = QuickFolders.Util.getGradientsLastColor(el, "#FFF");
   *
   * @example
   * // Using a gradient string directly
   * const gradient = "linear-gradient(to bottom, rgba(255,0,0,1) 0%, rgba(0,0,255,1) 100%)";
   * const color = QuickFolders.Util.getGradientsLastColor(gradient);
   */
  getGradientsLastColor: function (styleValueOrElement, fallbackColor = "") {
    let resultBackgroundColor = "";
    let background = "";
    if (!styleValueOrElement) {
      return "";
    }

    if (typeof styleValueOrElement === "string") {
      background = styleValueOrElement;
    } else {
      const styles =
        styleValueOrElement instanceof CSSStyleDeclaration
          ? styleValueOrElement
          : styleValueOrElement.ownerDocument.defaultView.getComputedStyle(styleValueOrElement);

      // 1. get the background-image value
      background = styles.backgroundImage;
      fallbackColor = fallbackColor || styles.backgroundColor; // to be tested
    }

    // 2. if no gradient, return backgroundColor
    if (!background || background === "none") {
      return fallbackColor || "";
    }

    // try to match last rgb(), rgba(), or hex color// remove linear-gradient(...) wrapper
    let inner = background.replace(/^linear-gradient\(([\s\S]*)\)$/, "$1");
    let stops = inner.match(/(?:rgba?\([^)]+\)|#[0-9a-fA-F]{3,8})(?:\s+[0-9.%]+)?/g) || [];

    const GRADIENT_STOP_INDEX = new Map([
      ["to bottom", 1],
      ["to right", 1],
      ["to top", 0],
      ["to left", 0],
      ["to top left", 0],
      ["to top right", 0],
      ["to bottom left", 1],
      ["to bottom right", 1],
    ]);
    const typeMatch = background.match(/^(\w+-gradient)\((.*)\)$/);

    // check if first param is a direction
    let direction =
      [...GRADIENT_STOP_INDEX].find(([key, _index]) => inner.startsWith(key))?.[1] ?? null;
    if (typeMatch && direction !=null) {
      stops.shift(); // only keep values
    }

    // default: pick last stop
    let colorStopIndex = 0;
    switch (direction) {
      case 0:
        colorStopIndex = 0;
        break;
      case 1: // fall through
      default:
        colorStopIndex = stops.length - 1;
        break;
    }
    // extract color from stop (strip position if any)
    if (stops[colorStopIndex]) {
      let lastStop = stops[colorStopIndex].match(/(rgba?\([^)]+\)|#[0-9a-fA-F]{3,8})/);
      if (lastStop) {
        resultBackgroundColor = lastStop[1];
      }
    }
    return resultBackgroundColor;
  },
};  // QuickFolders.Util


Object.defineProperty(QuickFolders.Util, "Accounts",
{ get: function() {
    return Array.from(MailServices.accounts.accounts);
  }
});


// the following adds the notifyTools API as a util method to communicate with the background page
// this mechanism will be used to replace legacy code with API calls.
try {
  const { ExtensionParent } = ChromeUtils.importESModule(
    "resource://gre/modules/ExtensionParent.sys.mjs"
  );

  QuickFolders.Util.extension = ExtensionParent.GlobalManager.getExtension("quickfolders@curious.be");
  Services.scriptloader.loadSubScriptWithOptions(
    QuickFolders.Util.extension.rootURI.resolve("chrome/content/scripts/notifyTools.js"),
    {
      target: QuickFolders.Util,
      allowUnsafeURL: true,
    }
  );

} catch(ex) {
  console.log(ex);
}

function promptForNewFolder(data) {
  const requestId = crypto.randomUUID();
  const url = new URL(browser.runtime.getURL("html/new-folder.html"));
  url.searchParams.set("request", requestId);
  const dialogUrl = url.href;

  return new Promise((resolve, reject) => {
    let windowId;
    let popupHadFocus = false;
    let focusReturns = 3;
    const onFocusChanged = (id) => {
      if (id === windowId) {
        popupHadFocus = true;
      } else if (popupHadFocus && focusReturns > 0) {
        // A single focus loss can emit several events before the popup is raised.
        popupHadFocus = false;
        focusReturns--;
        browser.windows.update(windowId, { focused: true }).catch(() => {
          // The popup can be closed while the focus request is pending.
        });
      }
    };
    const cleanup = () => {
      browser.runtime.onMessage.removeListener(onMessage);
      browser.windows.onRemoved.removeListener(onRemoved);
      browser.windows.onFocusChanged.removeListener(onFocusChanged);
    };
    const onRemoved = (id) => {
      if (id === windowId) {
        cleanup();
        resolve(null);
      }
    };
    const onMessage = (message, sender) => {
      if (
        message?.command !== "quickfolders-new-folder" ||
        message.requestId !== requestId ||
        sender.url !== dialogUrl
      ) {
        return false;
      }
      if (message.action === "load") {
        return Promise.resolve(data);
      }
      if (message.action === "submit") {
        cleanup();
        resolve(message);
        return Promise.resolve(true);
      }
      return false;
    };

    browser.runtime.onMessage.addListener(onMessage);
    browser.windows.onRemoved.addListener(onRemoved);
    browser.windows.onFocusChanged.addListener(onFocusChanged);
    browser.windows
      .create({
        url: dialogUrl,
        type: "popup",
        width: 460,
        height: data.categories.length ? 285 : 230,
        allowScriptsToClose: true,
      })
      .then(
        async (popup) => {
          windowId = popup.id;
          popupHadFocus = popup.focused;
          // The title-bar close button can be used as soon as the popup appears.
          try {
            await browser.windows.get(windowId);
          } catch {
            onRemoved(windowId);
          }
        },
        (error) => {
          cleanup();
          reject(error);
        }
      );
  });
}

async function createFolder(destination, name) {
  // ESR 140 waits for folderAdded. An IMAP failure can leave that promise pending.
  let timeout;
  try {
    return await Promise.race([
      browser.folders.create(destination, name),
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Timed out waiting for the new folder.")),
          60000
        );
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

export async function createFolderFromDialog(data) {
  const options = await promptForNewFolder(data);
  if (!options) {
    return { cancelled: true };
  }
  if (typeof options.folderName !== "string" || !options.folderName.trim()) {
    throw new Error("Missing folder name.");
  }

  const parent = await browser.Utilities.getMailFolderFromUri(data.parentUri);
  const isAccountRoot = parent?.path === "/";
  const destination = isAccountRoot
    ? await browser.accounts.get(parent.accountId, false)
    : parent?.id;
  if (!destination) {
    throw new Error("The parent folder is no longer available.");
  }
  const name = options.folderName;
  const children = await browser.folders.getSubFolders(destination, false);
  const child =
    children.find((folder) => folder.name === name) ?? (await createFolder(destination, name));

  // ESR 140 can resolve creation for another child added under the same parent.
  const [actualParent] = await browser.folders.getParentFolders(child.id, false);
  // Manifest V2 omits the account root from getParentFolders.
  const parentMatches = isAccountRoot ? !actualParent : actualParent?.id === parent.id;
  if (child.name !== name || child.accountId !== parent.accountId || !parentMatches) {
    throw new Error("Thunderbird did not confirm the requested child folder.");
  }
  const uri = await browser.Utilities.getChildFolderUri(data.parentUri, child.id);
  if (!uri) {
    throw new Error("The confirmed folder is not available to quickMove.");
  }

  return {
    uri,
    createTab: options.createTab === true,
    category:
      data.categories.includes(options.category) || options.category === null
        ? options.category
        : data.currentCategory,
  };
}

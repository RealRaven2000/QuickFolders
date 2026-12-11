const requestId = new URLSearchParams(location.search).get("request");
const request = (action, data = {}) => browser.runtime.sendMessage({
  command: "quickfolders-new-folder",
  requestId,
  action,
  ...data,
});
const data = await request("load");

if (data) {
  const form = document.querySelector("form");
  const name = document.getElementById("folder-name");
  const createTab = document.getElementById("create-tab");
  const category = document.getElementById("category");
  const accept = document.getElementById("accept");
  const cancel = document.getElementById("cancel");
  const picker = document.getElementById("category-picker");
  const message = (key) => browser.i18n.getMessage(key);

  document.documentElement.lang = browser.i18n.getUILanguage();
  document.title = message("qf.prompt.newFolder.title");
  document.getElementById("folder-label").textContent =
    message("qf.prompt.newFolder.newChildName").replace("{0}", () => data.parentName);
  document.getElementById("create-tab-label").textContent =
    message("qf.prompt.newFolder.createQFtab");
  document.getElementById("category-label").textContent = message("qf.prompt.newFolder.category");
  accept.textContent = message("message.btn.accept");
  cancel.textContent = message("message.btn.cancel");
  name.value = data.folderName;
  createTab.checked = false;

  if (data.categories.length) {
    const defaultCategory = data.currentCategory || "";
    category.add(new Option(message("qfUncategorized"), ""));
    if (defaultCategory && !data.categories.includes(defaultCategory)) {
      category.add(new Option(defaultCategory.split("|").join(", "), defaultCategory));
    }
    for (const value of data.categories) {
      category.add(new Option(value, value));
    }
    category.value = defaultCategory;
    picker.hidden = false;
    createTab.addEventListener("change", () => {
      category.disabled = !createTab.checked;
    });
  }

  const updateAccept = () => {
    accept.disabled = !name.value.trim();
  };
  name.addEventListener("input", updateAccept);
  updateAccept();
  cancel.addEventListener("click", () => window.close());
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      window.close();
    }
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    accept.disabled = true;
    try {
      await request("submit", {
        folderName: name.value,
        createTab: createTab.checked,
        category: picker.hidden ? data.currentCategory : category.value || null,
      });
    } finally {
      window.close();
    }
  });

  form.hidden = false;
  name.focus();
  name.select();
}

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { cleanFindRelatedMatch } from "../scripts/find-related.mjs";

const captureBrackets = String.raw`(\[Honey[^\]]*\]).*\b\d{3}\b`;
const captureInsideBrackets = String.raw`\[(Honey[^\]]*)\].*\b\d{3}\b`;

test("the exception preserves only punctuation escaped literally in the selected capture", () => {
  for (const [pattern, subject, group, expected] of [
    [captureBrackets, "[Honey-badgers] - Project #123!", 1, "[Honey badgers]"],
    [String.raw`(\[Honey\-badgers\])`, "[Honey-badgers]", 1, "[Honey-badgers]"],
    [String.raw`(Honey)-(\[badgers\])`, "Honey-[badgers]", 2, "[badgers]"],
    [String.raw`((?=\[)(?:\[Honey.*\]))`, "[Honey-badgers]", 1, "[Honey badgers]"],
    [String.raw`((?=\[).*)`, "[Honey-badgers]", 1, "Honey badgers"],
    [String.raw`(?<name>Honey[\-]badgers)`, "Honey-badgers", 1, "Honey badgers"],
    ["(Honey/badgers)", "Honey/badgers", 1, "Honey badgers"],
    [String.raw`(Honey\/badgers)`, "Honey/badgers", 1, "Honey/badgers"],
  ]) {
    const capture = new RegExp(pattern).exec(subject)[group];
    assert.equal(cleanFindRelatedMatch(capture, { pattern, group }), expected, pattern);
  }
});

test("Find Related applies the rule's punctuation setting to the selected capture", async () => {
  const source = await readFile(new URL("../qf-background.js", import.meta.url), "utf8");
  const start = source.indexOf("const findRelatedFilterByTab =");
  const end = source.indexOf("\n}", source.indexOf("async function filterMailsRegex("));
  assert.ok(start >= 0 && end > start);
  let wordsOnly = true;
  let quickFilterText;
  let previousSearch;
  const context = vm.createContext({
    cleanFindRelatedMatch,
    Preferences: {
      get: (name) => name === "findRelated.behavior.stripSpecialCharacters" && wordsOnly,
      set: async (name, value) => {
        assert.equal(name, "findRelated.lastSearchVal");
        previousSearch = value;
      },
    },
    messenger: {
      tabs: { onRemoved: { addListener() {} } },
      Utilities: { blurQuickFilterSearch: async () => {} },
      mailTabs: {
        getSelectedMessages: async () => ({
          messages: [{ subject: "[Honeybadgers] - Project #123!" }],
        }),
      },
    },
    browser: {
      mailTabs: {
        setQuickFilter: async (tabId, options) => {
          assert.equal(tabId, 17);
          quickFilterText = options.text.text;
        },
      },
    },
  });
  vm.runInContext(source.slice(start, end + 2), context);

  const rule = { group: 1, searchSelected: ["subject"], searchCriteria: ["subject"] };
  for (const [pattern, preservePunctuation, expected] of [
    [captureBrackets, true, "[Honeybadgers]"],
    [captureInsideBrackets, true, "Honeybadgers"],
    [captureBrackets, false, "Honeybadgers"],
    [captureBrackets, undefined, "Honeybadgers"],
  ]) {
    const options = { ...rule, pattern };
    if (preservePunctuation !== undefined) {
      options.preservePunctuation = preservePunctuation;
    }
    await context.filterMailsRegex(options, 17);
    assert.equal(quickFilterText, expected);
    assert.equal(previousSearch, expected);
  }

  wordsOnly = false;
  await context.filterMailsRegex({ ...rule, pattern: captureBrackets, preservePunctuation: false }, 17);
  assert.equal(quickFilterText, "[Honeybadgers]");
});

test("Find Related can keep edited Quick Filter text independently in each tab", async () => {
  const source = await readFile(new URL("../qf-background.js", import.meta.url), "utf8");
  const start = source.indexOf("const findRelatedFilterByTab =");
  const end = source.indexOf("async function filterMailsRegex(");
  assert.ok(start >= 0 && end > start);
  const textByTab = new Map([[17, ""], [23, ""]]);
  const updates = [];
  const blurred = [];
  let keepEdits = true;
  const context = vm.createContext({
    Preferences: {
      get: () => keepEdits,
      set: async () => {},
    },
    messenger: {
      tabs: { onRemoved: { addListener() {} } },
      Utilities: {
        getQuickFilterSearchText: async (tabId) => textByTab.get(tabId),
        blurQuickFilterSearch: async (tabId) => blurred.push(tabId),
      },
    },
    browser: {
      mailTabs: {
        setQuickFilter: async (tabId, { text }) => {
          updates.push([tabId, text.text]);
          textByTab.set(tabId, text.text);
        },
      },
    },
  });
  vm.runInContext(source.slice(start, end), context);

  const run = (tabId, text) => context.applyFindRelatedFilter(tabId, { text });
  assert.equal(await run(17, "first"), true);
  assert.equal(await run(23, "other tab"), true);
  assert.equal(await run(17, "second"), true);

  textByTab.set(17, "manually refined second");
  assert.equal(await run(17, "third"), false);
  assert.equal(textByTab.get(17), "manually refined second");
  assert.deepEqual(blurred, [17, 23, 17]);

  textByTab.set(17, "");
  assert.equal(await run(17, "third"), true);

  textByTab.set(17, "manually refined third");
  keepEdits = false;
  assert.equal(await run(17, "fourth"), true);
  assert.deepEqual(updates, [
    [17, "first"],
    [23, "other tab"],
    [17, "second"],
    [17, "third"],
    [17, "fourth"],
  ]);
  assert.deepEqual(blurred, [17, 23, 17, 17, 17]);
});

test("the rule editor saves checkbox changes immediately and refreshes the active toolbar rule", async () => {
  const source = await readFile(new URL("../html/options-ui.js", import.meta.url), "utf8");
  const preferencesSource = await readFile(
    new URL("../html/options-preferences.js", import.meta.url),
    "utf8"
  );
  const olderRule = {
    title: "Older rule",
    pattern: captureBrackets,
    group: 1,
    searchSelected: '["subject"]',
    searchCriteria: '["subject"]',
  };
  const prefs = {
    "findRelated.list": JSON.stringify({ items: [olderRule, { ...olderRule, title: "Second rule" }] }),
    "findRelated.lastIdx": 1,
  };
  const readRules = () => JSON.parse(prefs["findRelated.list"]).items;
  const writes = [];
  const checkbox = {
    checked: false,
    addEventListener(event, listener) {
      assert.equal(event, "change");
      this.change = listener;
    },
  };
  const option = { value: "1" };
  const list = {
    selectedIndex: 1,
    selectedOptions: [option],
    options: { item: () => option },
    addEventListener() {},
  };
  const fields = { querySelectorAll: () => [] };
  const elements = {
    findRelatedList: list,
    findRelatedTitle: {},
    findRelatedPattern: {},
    findRelatedGroup: {},
    findRelatedPreservePunctuation: checkbox,
    searchSelectedFields: fields,
    searchCriteriaFields: fields,
    addFindRelated: { addEventListener() {} },
    updateFindRelated: { addEventListener() {} },
    deleteFindRelated: { addEventListener() {} },
  };
  const QuickFolders = { Util: { logDebug() {} } };
  const context = vm.createContext({
    document: {
      getElementById: (id) => elements[id],
      querySelector: () => ({ getAttribute: () => null }),
    },
    QuickFolders,
    browser: {
      storage: {
        local: {
          get: async () => ({ settings: { ...prefs } }),
          set: async ({ settings }) => {
            await new Promise((resolve) => setImmediate(resolve));
            writes.push(settings);
            Object.assign(prefs, settings);
          },
        },
        onChanged: { addListener() {} },
      },
    },
  });
  vm.runInContext(preferencesSource, context);
  vm.runInContext(source, context);
  await QuickFolders.Preferences.ensureReady();

  const editor = QuickFolders.Options;
  let populateCount = 0;
  editor.populateFindRelated = () => populateCount++;
  await editor.configureRelatedTab();
  await editor.configureRelatedTab();
  assert.equal(populateCount, 1);
  await editor.selectFindRelated_listItem({ target: list });
  elements.findRelatedPattern.value = "unsaved draft";
  checkbox.checked = true;
  checkbox.change({ target: checkbox });

  list.selectedIndex = 0;
  list.selectedOptions = [{ value: "8" }];
  await editor.selectFindRelated_listItem({ target: list });
  assert.equal(checkbox.checked, false);
  assert.equal(readRules()[1].preservePunctuation, true);
  assert.equal(readRules()[1].pattern, captureBrackets);
  assert.equal(writes.length, 1);
  assert.equal(writes[0]["findRelated.preservePunctuation"], true);

  checkbox.checked = false;
  checkbox.change({ target: checkbox });
  await editor.findRelatedSave;
  assert.equal(readRules()[0].preservePunctuation, false);
  assert.equal(writes[1]["findRelated.preservePunctuation"], true);

  list.selectedIndex = 1;
  list.selectedOptions = [option];
  await editor.selectFindRelated_listItem({ target: list });
  assert.equal(checkbox.checked, true);
  checkbox.checked = false;
  elements.findRelatedPattern.value = captureInsideBrackets;
  await editor.updateFindRelated();
  assert.equal(readRules()[1].preservePunctuation, false);
  assert.equal(writes[2]["findRelated.preservePunctuation"], false);
  assert.equal(writes[2]["findRelated.pattern"], captureInsideBrackets);
  assert.equal(prefs["findRelated.lastIdx"], 1);
});

test("choosing a rule and repeating it via the toolbar both pass its exception to the background", async () => {
  const source = await readFile(
    new URL("../chrome/content/quickfolders-interface.js", import.meta.url),
    "utf8"
  );
  const methods = ["createMenuItem_findRelated", "findRelated_Click"].map((name) => {
    const start = source.indexOf(`  ${name}:`);
    const end = source.indexOf("\n  },", start);
    assert.ok(start >= 0 && end > start);
    return source.slice(start, end + 4);
  });
  const prefs = {};
  const requests = [];
  const toolbar = vm.runInNewContext(`({${methods.join(",")}})`, {
    QuickFolders: {
      Preferences: {
        setPrefsGroup: async (entries) => Object.assign(prefs, entries),
        getStringPref: (key) => prefs[key],
        getIntPref: (key) => prefs[key],
        getBoolPref: (key) => prefs[key],
      },
      Util: {
        logDebug() {},
        getSelectedMsgUris: () => ["message://fixture"],
        notifyTools: { notifyBackground: (request) => requests.push(request) },
      },
    },
  });
  toolbar.createIconicElement = (tagName, className) => {
    const attrs = new Map();
    return {
      tagName,
      classList: { contains: (name) => name === className },
      setAttribute: (name, value) => attrs.set(name, String(value)),
      getAttribute: (name) => attrs.get(name),
      parentElement: { querySelectorAll: () => [] },
    };
  };
  const rule = {
    idx: 0,
    pattern: captureBrackets,
    group: 1,
    searchSelected: '["subject"]',
    searchCriteria: '["subject"]',
  };
  await toolbar.findRelated_Click({
    target: toolbar.createMenuItem_findRelated({ ...rule, preservePunctuation: true }),
  });
  await toolbar.findRelated_Click({ target: { tagName: "toolbarbutton" } });
  await toolbar.findRelated_Click({
    target: toolbar.createMenuItem_findRelated({ ...rule, idx: 1 }),
  });
  assert.deepEqual(requests.map((request) => request.func), Array(3).fill("filterMailsRegex"));
  assert.deepEqual(
    requests.map((request) => JSON.parse(request.searchOptions).preservePunctuation),
    [true, true, false]
  );
});

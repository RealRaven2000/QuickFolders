/* Shared localized markup formatter for extension HTML pages. */
/* globals getSaleEndLabel */
/* exported formatAll, parseHTMLFragment, replaceNested */
"use strict";

/**
 * replaceNested
 * Replaces all `{+id}` placeholders in a string with their corresponding
 * localized messages from `messenger.i18n.getMessage(id)`.
 * Supports nested placeholders by repeatedly resolving until no more changes occur,
 * with a maximum loop limit to avoid infinite recursion.
 * Substitutions inherit surrounding formatting; use explicit tags for emphasis.
 *
 * @param {string} text - The input string containing `{+id}` placeholders.
 * @returns {string} - The string with all `{+id}` placeholders replaced.
 */
function replaceNested(text) {
  let result = text;
  const maxLoops = 5; // prevent infinite recursion

  for (let i = 0; i < maxLoops; i++) {
    let changed = false;

    result = result.replace(/\{\+([\w.]+)\}/g, (_, id) => {
      const replacement = messenger.i18n.getMessage(id) || `{+${id}}`;
      if (replacement !== `{+${id}}`) {
        changed = true;
      }
      return replacement;
    });

    if (!changed) {
      break;
    }
  }

  return result;
}

function specialAttributes(str, content) {
  if (!str) {
    return "";
  }

  let out = [];
  let title;

  for (const p of str.split(/\s+/)) {
    const [k, v] = p.split("=");

    if (!k || !v) {
      continue;
    }

    if (k === "class" && v.includes("maintenance")) {
      // for class=maintenance the tag contains the maintenance version number!
      const tooltip = messenger.i18n.getMessage("whats-new-maintenance", [content]);
      title = `title="${tooltip}"`;
    }

    out.push(`${k}="${v}"`);
  }
  if (title) {
    out.push(title);
  }

  return out.join(" ");
}

// eslint-disable-next-line no-unused-vars
function formatAll(txt, { escapeHtml = false } = {}) {
  if (!txt) {
    return "";
  }
  let localizedMsg = replaceNested(txt);
  if (escapeHtml) {
    localizedMsg = localizedMsg.replace(/<(.*?)>/g, "<span class='htmltag'>&lt;$1&gt;</span>");
  }

  const salesEnd = localizedMsg.includes("{salesEnd}") && typeof getSaleEndLabel === "function"
    ? getSaleEndLabel()
    : "";

  return localizedMsg
    .replace(
      // eslint-disable-next-line no-useless-escape
      /\{support(?: ([\w\-]+))?\}/g,
      (dummy, topic) => `<a class='contactsupport' data-topic='${topic || ""}' href='#'>`
    )
    .replace(/\{\/support\}/g, "</a>")
    // "switchtorelease" article link to be replaced with future announcement of compatibility for experimental Add-ons (RC only)
    // future: add "switchtoESR" link (once official announcement is made)
    .replace(
      /\{a (?:release|switchtorelease)\}/g,
      "<a href='https://blog.thunderbird.net/2025/03/thunderbird-release-channel-update/'>"
    )
    .replace(
      /\{a compatCheck\}/g,
      "<a href='https://addons.thunderbird.net/thunderbird/addon/addon-compatibility-check/' class='native'>"
    )
    .replace(
      /\{a apiwork\}/g,
      "<a href='https://blog.thunderbird.net/2026/03/thunderbird-monthly-development-digest-march-2026/'>"
    )
    .replace(/\{L(?:\s+([^}]+))?\}/gi, (_, attrs) => {
      // attrs will be undefined if no class specified
      return attrs ? `<li ${attrs}>` : "<li>";
    })
    .replace(/\{\/L\}/gi, "</li>")
    .replace(/\{salesEnd\}/g, salesEnd)
    .replace(/\{h3\}/g, "<h3>")
    .replace(/\{\/h3\}/g, "</h3>")
    .replace(/\{bold\}/g, "<b>")
    .replace(/\{\/bold\}/g, "</b>")
    .replace(/\{b(?:\s+([^}]+))?\}(.*?)\{\/b\}/g, (_, attrs, content) => {
      const attrStr = attrs ? specialAttributes(attrs, content) : "";
      return attrStr ? `<b ${attrStr}>${content}</b>` : `<b>${content}</b>`;
    })
    .replace(/\{hr\}/g, "<hr>")
    .replace(/\{pre\}/g, "<pre>")
    .replace(/\{preEnd\}/g, "</pre>")
    .replace(/\{(?:i|italic)\}/g, "<i>")
    .replace(/\{\/(?:i|italic)\}/g, "</i>")
    .replace(/\{emph\}/g, "<span class='important'>")
    .replace(/\{\/emph\}/g, "</span>")
    .replace(/\{\{(%.*?%)\}\}/g, "<code>$1</code>")
    .replace(/\{\{(.*?)\}\}/g, "<code param>$1</code>")
    .replace(/\{U\}/gi, "<ul>")
    .replace(/\{\/U\}/gi, "</ul>")
    .replace(/\{P(?:\s+([^}]+))?\}/gi, (_, attrs) => {
      // attrs will be undefined if no class specified
      return attrs ? `<p ${attrs}>` : "<p>";
    })
    .replace(
      /\{ARelease\}/g,
      "<a href='https://blog.thunderbird.net/2025/03/thunderbird-release-channel-update/'>"
    )
    .replace(
      /\{AcompatCheck\}/g,
      "<a href='https://addons.thunderbird.net/thunderbird/addon/addon-compatibility-check/' class='native'>"
    )
    .replace("$news.minimal$", () => messenger.i18n.getMessage("news.minimal"))
    .replace(/\{\/A\}/g, "</a>")
    .replace(/\{\/P\}/gi, "</p>")
    .replace(/\{aSnippets\}/g, "<a class='snippets-settings' href='#'>")
    .replace(/\{a ([^}]+?)\}/g, "<a $1>")
    .replace(/\{\/a\}/gi, "</a>")
    .replace(/\{br\}/gi, "<br>")
    .replace(/\{sect\}/g, "</ul> <h3 class='section'>")
    .replace(/\{\/sect\}/g, "</h3> <ul>")
    .replace(/\[issue (\d*)\]/g, "<a class='issue' no='$1' href='#'>[issue $1]</a>")
    .replace(/\[Bugzilla (\d*)\]/g, "<a class='bugzilla' no='$1' href='#'>[Bugzilla $1]</a>")
    .replace(/\[\[([^\]]+)\]\]/g, "<code class='keystroke'>$1</code>")
    .replace(/\[(.|F\d*|CTRL|ALT)\]/g, "<code class='keystroke'>$1</code>")
    .replace(/\{code\}(.*?)\{\/code\}/g, "<code>$1</code>");
  // DANGEROUS .replaceAll("''", '"');
  // {sect}Section title{/sect} starts a new section and list.
}

// replace unsafe innerHTML injections
// note: this will add closing tags and other markup ,e.g. <tr> or <table>
// eslint-disable-next-line no-unused-vars
function parseHTMLFragment(htmlString) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, "text/html");

  // Spread childNodes to an array to avoid live list mutation issues
  const nodes = [...doc.body.childNodes];
  const fragment = document.createDocumentFragment();
  // appendChild moves nodes from doc.body to fragment (not cloned)
  nodes.forEach((node) => fragment.appendChild(node));
  return fragment;
}

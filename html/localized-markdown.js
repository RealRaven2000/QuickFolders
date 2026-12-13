/* globals replaceNested */
/* exported formatLocalizedMarkdown */
"use strict";

// Format only explicitly selected text leaves; code contents remain literal.
// eslint-disable-next-line no-unused-vars
function formatLocalizedMarkdown(element) {
  const parts = replaceNested(element.textContent).split(
    /(`[^`\r\n]+`|\[\[[^\]\r\n]+\]\]|\*\*[^*`]+\*\*|(?<!\*)\*[^*`]+\*(?!\*))/
  );
  const fragment = document.createDocumentFragment();
  for (const part of parts) {
    if (/^\[\[[^\]\r\n]+\]\]$/.test(part)) {
      const keycap = document.createElement("kbd");
      keycap.className = "keystroke";
      keycap.textContent = part.slice(2, -2);
      fragment.appendChild(keycap);
      continue;
    }
    const bold = /^\*\*[^*]+\*\*$/.test(part);
    const italic = /^\*[^*]+\*$/.test(part);
    const code = /^`[^`\r\n]+`$/.test(part);
    if (code || bold || italic) {
      const formatted = document.createElement(code ? "code" : bold ? "strong" : "em");
      if (code) {
        formatted.className = "inline";
      }
      const markerLength = bold ? 2 : 1;
      formatted.textContent = part.slice(markerLength, -markerLength);
      fragment.appendChild(formatted);
    } else {
      fragment.appendChild(document.createTextNode(part));
    }
  }
  element.replaceChildren(fragment);
}

// Scan the original pattern because RegExp.source can add escapes of its own.
function escapedCapturePunctuation({ pattern, group, unicodeSets }) {
  const punctuation = new Set();
  const assertions = [];
  let classDepth = 0;
  let captureIndex = 0;
  let captureDepth = group === 0 ? 0 : -1;
  let assertionDepth = 0;
  let captureAssertionDepth = 0;

  for (let index = 0; index < pattern.length; index++) {
    const character = pattern[index];
    if (character === "\\") {
      const escaped = String.fromCodePoint(pattern.codePointAt(index + 1));
      index += escaped.length;
      if (
        !classDepth &&
        captureDepth >= 0 &&
        assertionDepth === captureAssertionDepth &&
        /[\p{P}\p{S}]/u.test(escaped)
      ) {
        punctuation.add(escaped);
      }
      continue;
    }

    if (character === "[" && (!classDepth || unicodeSets)) {
      classDepth++;
    } else if (character === "]" && classDepth) {
      classDepth--;
    } else if (!classDepth && character === "(") {
      const prefix = pattern.slice(index, index + 4);
      const isAssertion = /^\(\?<?[=!]/.test(prefix);
      assertions.push(isAssertion);
      if (isAssertion) {
        assertionDepth++;
      }
      if (!prefix.startsWith("(?") || (prefix.startsWith("(?<") && !isAssertion)) {
        captureIndex++;
        if (captureIndex === group) {
          captureDepth = assertions.length;
          captureAssertionDepth = assertionDepth;
        }
      }
    } else if (!classDepth && character === ")") {
      if (assertions.length === captureDepth) {
        break;
      }
      if (assertions.pop()) {
        assertionDepth--;
      }
    }
  }
  return punctuation;
}

export function cleanFindRelatedMatch(searchValue, capture) {
  let words = /(?:[\p{L}\p{N}]\p{M}*)+/gu;
  if (capture) {
    const punctuation = escapedCapturePunctuation(capture);
    if (punctuation.size) {
      const codePoints = Array.from(punctuation, (character) =>
        "\\u{" + character.codePointAt(0).toString(16) + "}"
      ).join("");
      words = new RegExp("(?:[\\p{L}\\p{N}]\\p{M}*|[" + codePoints + "])+", "gu");
    }
  }
  return searchValue.match(words)?.join(" ") ?? "";
}

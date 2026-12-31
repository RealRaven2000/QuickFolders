/* Tab property edits are relative to the snapshot the user opened. */
export function mergeTabProperties(entry, before, after) {
  const next = { ...entry };
  const mask = before.flags ^ after.flags;
  if (mask) {
    next.flags = ((entry.flags || 0) & ~mask) | (after.flags & mask);
    if (!next.flags) {
      delete next.flags;
    }
  }

  const defaults = {
    fromIdentity: "default",
    toAddress: "",
    cssBack: "",
    cssColor: "",
    customPalette: null,
  };
  for (const [key, fallback] of Object.entries(defaults)) {
    if (before[key] === after[key]) {
      continue;
    }
    const current = entry[key] ?? fallback;
    if (current !== before[key] && current !== after[key]) {
      throw new Error("This setting changed in another window. Reopen the tab properties.");
    }
    if (after[key] === fallback) {
      delete next[key];
    } else {
      next[key] = after[key];
    }
  }
  return next;
}

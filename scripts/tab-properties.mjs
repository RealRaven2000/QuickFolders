/* BEGIN LICENSE BLOCK

QuickFolders is released under the Creative Commons (CC BY-ND 4.0)
Attribution-NoDerivatives 4.0 International (CC BY-ND 4.0)
For details, please refer to license.txt in the root folder of this extension

END LICENSE BLOCK */

/* Tab property edits are relative to the snapshot the user opened. */
export class TabPropertiesConflictError extends Error {}

export function mergeTabProperties(entry, before, after, reset = false) {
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
    if (!reset && before[key] === after[key]) {
      continue;
    }
    const current = entry[key] ?? fallback;
    if (current !== before[key] && current !== after[key]) {
      throw new TabPropertiesConflictError();
    }
    if (after[key] === fallback || (key === "fromIdentity" && !after[key])) {
      delete next[key];
    } else {
      next[key] = after[key];
    }
  }
  return next;
}

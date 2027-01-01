"use strict";
/* BEGIN LICENSE BLOCK

QuickFolders is released under the Creative Commons (CC BY-ND 4.0)
Attribution-NoDerivatives 4.0 International (CC BY-ND 4.0)
For details, please refer to license.txt in the root folder of this extension

END LICENSE BLOCK */

/* globals setupTabColorEditor */

document.documentElement.lang = messenger.i18n.getUILanguage();
i18n.updateDocument();
const params = new URLSearchParams(location.hash.slice(1));
const tabName = params.get("tabName");
const categories = (params.get("categories") || "").split("|").filter(Boolean);
document.getElementById("tabName").textContent = tabName;
const context = document.getElementById("context");
context.textContent = categories.join(" · ");
context.hidden = !categories.length;
document.title = tabName + " – " + document.title;

let lastHeaderStyle;

function styleTabHeader(style) {
  const header = document.querySelector("#panel header");
  const color = style.get("tabColor");
  const image = style.get("tabImage") || "";
  const text = style.get("tabText");
  const signature = JSON.stringify([color, image, text]);
  if (signature === lastHeaderStyle) {
    return;
  }
  lastHeaderStyle = signature;
  // Remove overrides left by a previous gradient or custom color.
  header.style.removeProperty("background-color");
  header.style.removeProperty("background-image");
  header.style.removeProperty("color");
  header.style.removeProperty("text-shadow");
  const base = matchMedia("(prefers-color-scheme: dark)").matches ? "#22252c" : "#ffffff";
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  // Composite translucent tab colors and gradient stops over the panel.
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1, 1);
  if (color && CSS.supports("color", color)) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
  }
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  if (!image && (!color || color === "rgba(0, 0, 0, 0)")) {
    return;
  }
  header.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
  header.style.backgroundImage = image || "none";

  // Choose the foreground with the best worst-case contrast across the stops.
  const stops = image.match(/rgba?\([^)]+\)/g) || [header.style.backgroundColor];
  function luminance(stop) {
    ctx.fillStyle = header.style.backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = stop;
    ctx.fillRect(0, 0, 1, 1);
    const [red, green, blue] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (byte) => {
      const c = byte / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }
  const luminances = stops.map(luminance);
  if (text && CSS.supports("color", text)) {
    const ink = luminance(text);
    const readable = luminances.every(
      (value) => (Math.max(ink, value) + 0.05) / (Math.min(ink, value) + 0.05) >= 4.5
    );
    if (!readable) {
      header.style.textShadow = ink > 0.18 ? "0 1px 2px black" : "0 1px 2px white";
    }
    header.style.color = text;
    return;
  }
  const black = (Math.min(...luminances) + 0.05) / 0.05;
  const white = 1.05 / (Math.max(...luminances) + 0.05);
  header.style.color = black >= white ? "black" : "white";
  if (Math.max(black, white) < 4.5) {
    // Keep the tab gradient intact. Add contrast only around the lettering.
    const edge = black >= white ? "#ffffffb3" : "#000000cc";
    header.style.textShadow = `0 0 2px ${edge}, 0 1px 2px ${edge}`;
  }
}

let appliedHeader = params;
let paletteStyles;
let resetPending = false;
styleTabHeader(params);

function cssValue(field) {
  return field.value.replace(/^[a-z-]+\s*:/i, "").split(";")[0].trim();
}

function previewHeader(draftInk) {
  const scheme = fields.palette.checked ? fields.scheme.value : "default";
  const background = fields.custom.checked ? cssValue(fields.background) : "";
  const ink = draftInk ?? (fields.custom.checked ? cssValue(fields.ink) : "");
  const originalScheme = baseline.flags & controls.palette
    ? String(baseline.customPalette ?? 0)
    : "default";
  const wasCustom = Boolean(baseline.flags & controls.custom);
  if (scheme === originalScheme && fields.custom.checked === wasCustom &&
      (!wasCustom || (background === baseline.cssBack && ink === baseline.cssColor))) {
    styleTabHeader(appliedHeader);
    return;
  }

  const style = paletteStyles?.[scheme]
    ? new URLSearchParams(paletteStyles[scheme])
    : new URLSearchParams(appliedHeader);
  // Only preview gradients and colors. Never fetch images from typed CSS.
  if (background && /^(repeating-)?(linear|radial|conic)-gradient\(/i.test(background) &&
      !/url\(|image-set\(|var\(/i.test(background) && CSS.supports("background-image", background)) {
    style.set("tabImage", background);
  }
  if (ink && CSS.supports("color", ink)) {
    style.set("tabText", ink);
  }
  styleTabHeader(style);
}

const form = document.getElementById("settings");
const fields = form.elements;
const statusMessage = form.querySelector("output");
const colorEditor = document.getElementById("colorEditor");

const helpPanel = document.getElementById("help");
let hoveredTip = null;

function showTip(target) {
  if (!colorEditor.hidden) {
    return;
  }
  const tip = target?.closest("[data-tip]")?.dataset.tip || "";
  if (helpPanel.textContent !== tip) {
    helpPanel.textContent = tip;
    helpPanel.scrollTop = 0;
  }
}

for (const region of form.querySelectorAll("[data-tip]")) {
  region.addEventListener("pointerenter", () => {
    hoveredTip = region;
    showTip(region);
  });
  region.addEventListener("pointerleave", () => {
    hoveredTip = null;
    showTip(document.activeElement);
  });
}

form.addEventListener("focusin", (event) => {
  showTip(event.target);
});
form.addEventListener("focusout", (event) => {
  if (!event.relatedTarget?.closest("#settings")) {
    showTip(hoveredTip);
  }
});

function updateControls() {
  for (const field of [fields.background, fields.ink, fields.picker]) {
    field.disabled = !fields.custom.checked;
  }
  fields.scheme.disabled = !fields.palette.checked;
  statusMessage.value = "";
}

fields.picker.addEventListener("input", () => {
  fields.ink.value = fields.picker.value;
});
fields.ink.addEventListener("input", () => {
  if (/^#[0-9a-f]{6}$/i.test(fields.ink.value)) {
    fields.picker.value = fields.ink.value;
  }
});
form.addEventListener("input", (event) => {
  updateControls();
  if ([fields.custom, fields.palette, fields.scheme, fields.ink, fields.picker,
       fields.background].includes(event.target)) {
    previewHeader();
  }
});
form.addEventListener("reset", (event) => {
  event.preventDefault();
  if (!colorEditor.hidden || !baseline || saving) {
    return;
  }
  for (const name of Object.keys(controls)) {
    fields[name].checked = false;
  }
  fields.sender.value = "default";
  fields.recipient.value = "";
  fields.background.value = "";
  fields.ink.value = fields.picker.value = "#ffffff";
  fields.scheme.value = "0";
  updateControls();
  resetPending = true;
  previewHeader();
});
let parentContextId;
let baseline;
let controls;
let saving = false;

function readProperties() {
  const values = { ...baseline };
  if (resetPending) {
    values.flags = 0;
    values.fromIdentity = "default";
    values.toAddress = "";
    values.cssBack = values.cssColor = "";
    values.customPalette = null;
  }
  for (const [name, mask] of Object.entries(controls)) {
    if (!fields[name].disabled) {
      values.flags = fields[name].checked ? values.flags | mask : values.flags & ~mask;
    }
  }
  if (!fields.sender.disabled) {
    values.fromIdentity = fields.sender.value;
    values.toAddress = fields.recipient.value;
  }
  if (fields.custom.checked) {
    for (const [key, field] of [
      ["cssBack", fields.background],
      ["cssColor", fields.ink],
    ]) {
      if (!resetPending && field.value === baseline[key]) {
        continue;
      }
      values[key] = cssValue(field);
    }
  } else if (baseline.flags & controls.custom) {
    values.cssBack = "";
    values.cssColor = "";
  }
  if (fields.palette.checked) {
    if (resetPending || fields.scheme.value !== String(baseline.customPalette)) {
      values.customPalette = fields.scheme.value;
    }
  } else if (baseline.flags & controls.palette) {
    values.customPalette = null;
  }
  return values;
}

async function saveProperties(closeAfterSave) {
  if (!colorEditor.hidden || !baseline || saving || !form.reportValidity()) {
    return;
  }
  const reset = resetPending;
  const after = readProperties();
  if (!reset && Object.keys(after).every((key) => after[key] === baseline[key])) {
    if (closeAfterSave) {
      window.close();
    } else {
      statusMessage.value = messenger.i18n.getMessage("tabProperties.noChanges");
    }
    return;
  }
  saving = true;
  form.inert = true;
  statusMessage.value = messenger.i18n.getMessage("tabProperties.saving");
  try {
    const reply = await messenger.runtime.sendMessage({
      command: "saveTabProperties",
      parentContextId,
      folderURI: baseline.uri,
      reset,
      before: baseline,
      after,
    });
    if (!reply?.ok) {
      throw new Error(reply?.error || messenger.i18n.getMessage("tabProperties.saveFailed"));
    }
    baseline = after;
    resetPending = false;
    if (reply.header && (!closeAfterSave || reply.warning)) {
      appliedHeader = new URLSearchParams(reply.header);
      styleTabHeader(appliedHeader);
    }
    statusMessage.value = reply.warning || messenger.i18n.getMessage("tabProperties.saved");
    if (closeAfterSave && !reply.warning) {
      window.close();
    }
  } catch (error) {
    statusMessage.value = error.message;
  } finally {
    form.inert = false;
    saving = false;
  }
}

document.getElementById("apply").addEventListener("click", () => {
  saveProperties(false);
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  saveProperties(true);
});
document.getElementById("close").addEventListener("click", () => {
  window.close();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && colorEditor.hidden && !saving) {
    window.close();
  }
});
async function loadTabProperties() {
  const snapshot = await messenger.runtime.sendMessage({
    command: "getTabPropertiesPreview",
    token: params.get("token"),
  });
  if (!snapshot) {
    throw new Error(messenger.i18n.getMessage("tabProperties.expired"));
  }
  if (snapshot.tabIcon) {
    const icon = document.getElementById("tabIcon");
    icon.src = snapshot.tabIcon;
    icon.hidden = false;
  }
  if (!snapshot.systemPicker) {
    await setupTabColorEditor(form, colorEditor, previewHeader);
  }
  paletteStyles = snapshot.paletteStyles;
  const { properties, flagMasks } = snapshot;
  controls = {
    recursive: flagMasks.EMAIL_RECURSIVE,
    unread: flagMasks.SUPPRESS_UNREAD,
    count: flagMasks.SUPPRESS_COUNTS,
    omit: flagMasks.IGNORE_QUICKJUMP,
    mark: flagMasks.SETMAIL_UNREAD,
    custom: flagMasks.CUSTOM_CSS,
    palette: flagMasks.CUSTOM_PALETTE,
  };
  for (const [name, mask] of Object.entries(controls)) {
    fields[name].checked = Boolean(properties.flags & mask);
  }
  fields.recipient.value = properties.toAddress;
  fields.background.value = properties.cssBack;
  fields.ink.value = properties.cssColor;
  fields.picker.value = properties.cssColor || "#ffffff";
  fields.scheme.value = String(properties.customPalette ?? 0);

  const accounts = await messenger.accounts.list();
  for (const account of accounts) {
    for (const identity of account.identities || []) {
      if (!identity.email) {
        continue;
      }
      const label = identity.name ? `${identity.name} <${identity.email}>` : identity.email;
      fields.sender.add(new Option(label, identity.id));
    }
  }
  fields.sender.value = properties.fromIdentity;
  if (fields.sender.selectedIndex === -1) {
    const missing = new Option(
      messenger.i18n.getMessage("tabProperties.unavailableIdentity", properties.fromIdentity),
      properties.fromIdentity
    );
    fields.sender.add(missing);
    missing.selected = true;
  }
  const license = await messenger.runtime.sendMessage({ command: "getLicenseInfo" });
  const licensed = license?.status === "Valid";
  fields.sender.disabled = !licensed;
  fields.recipient.disabled = !licensed;
  fields.recursive.disabled = !licensed || license.keyType === 2;
  updateControls();
  parentContextId = snapshot.parentContextId;
  baseline = { ...properties, uri: snapshot.folderURI };
  form.querySelector(".scroll").hidden = false;
  if (licensed) {
    fields.sender.focus();
  } else {
    fields.unread.focus();
  }
}

loadTabProperties().catch((error) => {
  console.error("Could not load tab properties", error);
  statusMessage.value = error.message;
});

"use strict";

const params = new URLSearchParams(location.hash.slice(1));
const tabName = params.get("tabName");
const categories = (params.get("categories") || "").split("|").filter(Boolean);
document.getElementById("tabName").textContent = tabName;
const context = document.getElementById("context");
context.textContent = categories.join(" · ");
context.hidden = !categories.length;
document.title = tabName + " – Advanced Properties";

function styleTabHeader() {
  const header = document.querySelector("#panel header");
  const color = params.get("tabColor");
  const image = params.get("tabImage") || "";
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
  const luminances = stops.map(stop => {
    ctx.fillStyle = header.style.backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = stop;
    ctx.fillRect(0, 0, 1, 1);
    const [red, green, blue] = Array.from(ctx.getImageData(0, 0, 1, 1).data, byte => {
      const c = byte / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  });
  const black = (Math.min(...luminances) + 0.05) / 0.05;
  const white = 1.05 / (Math.max(...luminances) + 0.05);
  header.style.color = black >= white ? "black" : "white";
  if (Math.max(black, white) < 4.5) {
    // Keep the tab gradient intact. Add contrast only around the lettering.
    const edge = black >= white ? "#ffffffb3" : "#000000cc";
    header.style.textShadow = `0 0 2px ${edge}, 0 1px 2px ${edge}`;
  }
}

styleTabHeader();

const form = document.getElementById("settings");
const fields = form.elements;
const statusMessage = form.querySelector("output");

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
form.addEventListener("input", updateControls);
form.addEventListener("reset", () => {
  queueMicrotask(updateControls);
});
let baseline;
let controls;
let saving = false;

function readProperties() {
  const values = { ...baseline };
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
    for (const [key, field] of [["cssBack", fields.background], ["cssColor", fields.ink]]) {
      if (field.value === baseline[key]) {
        continue;
      }
      const value = field.value.replace(/^[a-z-]+\s*:/i, "").split(";")[0].trim();
      values[key] = value;
    }
  } else if (baseline.flags & controls.custom) {
    values.cssBack = "";
    values.cssColor = "";
  }
  if (fields.palette.checked) {
    if (fields.scheme.value !== String(baseline.customPalette)) {
      values.customPalette = fields.scheme.value;
    }
  } else if (baseline.flags & controls.palette) {
    values.customPalette = null;
  }
  return values;
}

async function saveProperties(closeAfterSave) {
  if (!baseline || saving || !form.reportValidity()) {
    return;
  }
  const after = readProperties();
  if (Object.keys(after).every(key => after[key] === baseline[key])) {
    if (closeAfterSave) {
      window.close();
    } else {
      statusMessage.value = "No changes";
    }
    return;
  }
  saving = true;
  form.inert = true;
  statusMessage.value = "Saving…";
  try {
    const reply = await messenger.runtime.sendMessage({
      command: "saveTabProperties",
      folderURI: baseline.uri,
      before: baseline,
      after,
    });
    if (!reply?.ok) {
      throw new Error(reply?.error || "Could not save tab properties.");
    }
    baseline = after;
    statusMessage.value = reply.warning || "Saved";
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
form.addEventListener("submit", event => {
  event.preventDefault();
  saveProperties(true);
});
document.getElementById("close").addEventListener("click", () => {
  window.close();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !saving) {
    window.close();
  }
});
async function loadTabProperties() {
  const snapshot = await messenger.runtime.sendMessage({
    command: "getTabPropertiesPreview",
    token: params.get("token"),
  });
  if (!snapshot) {
    throw new Error("The preview expired. Reopen it from the QuickFolders tab.");
  }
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
    const missing = new Option(`Unavailable identity (${properties.fromIdentity})`, properties.fromIdentity);
    fields.sender.add(missing);
    missing.selected = true;
  }
  const license = await messenger.runtime.sendMessage({ command: "getLicenseInfo" });
  const licensed = license?.status === "Valid";
  fields.sender.disabled = !licensed;
  fields.recipient.disabled = !licensed;
  fields.recursive.disabled = !licensed || license.keyType === 2;
  updateControls();
  baseline = { ...properties, uri: snapshot.folderURI };
  form.querySelector(".scroll").hidden = false;
  if (licensed) {
    fields.sender.focus();
  } else {
    fields.unread.focus();
  }
}

loadTabProperties().catch(error => {
  console.error("Could not load tab properties", error);
  statusMessage.value = error.message;
});

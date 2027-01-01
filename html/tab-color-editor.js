"use strict";
/* BEGIN LICENSE BLOCK

QuickFolders is released under the Creative Commons (CC BY-ND 4.0)
Attribution-NoDerivatives 4.0 International (CC BY-ND 4.0)
For details, please refer to license.txt in the root folder of this extension

END LICENSE BLOCK */

// eslint-disable-next-line no-unused-vars
async function setupTabColorEditor(form, editor, previewHeader) {
  // A running Thunderbird session may still have the previous message catalog.
  let colorHelp = messenger.i18n.getMessage("tabProperties.colorHelp");
  if (!colorHelp || editor.textContent.includes("__MSG_")) {
    try {
      const response = await fetch(messenger.runtime.getURL("_locales/en/messages.json"));
      const fallback = await response.json();
      i18n.updateSubtree(editor);
      for (const element of editor.querySelectorAll("*")) {
        for (const node of [...element.childNodes, ...element.attributes]) {
          if (node.nodeValue?.includes("__MSG_")) {
            node.nodeValue = node.nodeValue.replace(/__MSG_(.+?)__/g, (match, key) => {
              return fallback[key]?.message || match;
            });
          }
        }
      }
      colorHelp ||= fallback["tabProperties.colorHelp"].message;
    } catch (error) {
      console.error("Could not load color picker translations", error);
    }
  }
  const { ink, picker } = form.elements;
  const settings = form.querySelector(".scroll");
  const apply = form.querySelector("#apply");
  const reset = form.querySelector('button[type="reset"]');
  const submit = form.querySelector('button[type="submit"]');
  const plane = editor.querySelector("#plane");
  const hue = editor.querySelector("#hue");
  const saturation = editor.querySelector("#saturation");
  const brightness = editor.querySelector("#brightness");
  const hex = editor.querySelector("#hexColor");
  const native = editor.querySelector("#nativeColor");
  const accept = editor.querySelector("#useColor");
  const help = document.getElementById("help");

  const moreColors = editor.querySelector("#moreColors");

  function displayColor(color) {
    plane.style.setProperty("--hue", hue.value);
    plane.style.setProperty("--x", saturation.value + "%");
    plane.style.setProperty("--y", 100 - brightness.value + "%");
    editor.querySelector("#newColor").style.backgroundColor = color;
    accept.disabled = apply.disabled = false;
    hex.removeAttribute("aria-invalid");
    previewHeader(color);
  }

  function setHex(color) {
    const [r, g, b] = color.slice(1).match(/../g).map(pair => parseInt(pair, 16));
    const max = Math.max(r, g, b);
    const delta = max - Math.min(r, g, b);
    // Keep the last hue when moving through a neutral gray.
    if (delta) {
      let sector;
      if (max === r) {
        sector = (g - b) / delta;
      } else if (max === g) {
        sector = 2 + (b - r) / delta;
      } else {
        sector = 4 + (r - g) / delta;
      }
      hue.value = Math.round(60 * sector + 360) % 360;
    }
    saturation.value = max ? 100 * delta / max : 0;
    brightness.value = 100 * max / 255;
    displayColor(color);
  }

  function updateColor() {
    const h = hue.valueAsNumber / 60;
    const s = saturation.valueAsNumber / 100;
    const v = brightness.valueAsNumber / 100;
    function channel(offset) {
      const k = (offset + h) % 6;
      const intensity = v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
      return Math.round(255 * intensity).toString(16).padStart(2, "0");
    }
    hex.value = "#" + [5, 3, 1].map(channel).join("").toUpperCase();
    displayColor(hex.value);
  }

  function setPoint(event) {
    const rect = plane.getBoundingClientRect();
    saturation.value = 100 * (event.clientX - rect.left) / rect.width;
    brightness.value = 100 * (1 - (event.clientY - rect.top) / rect.height);
    updateColor();
  }

  plane.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }
    plane.setPointerCapture(event.pointerId);
    saturation.focus();
    setPoint(event);
  });
  plane.addEventListener("pointermove", (event) => {
    if (plane.hasPointerCapture(event.pointerId)) {
      setPoint(event);
    }
  });
  editor.addEventListener("input", (event) => {
    event.stopPropagation();
    if (event.target === hex) {
      if (/^#?[0-9a-f]{6}$/i.test(hex.value)) {
        setHex("#" + hex.value.replace(/^#/, ""));
      } else {
        accept.disabled = apply.disabled = true;
        hex.setAttribute("aria-invalid", "true");
      }
    } else if (event.target === native) {
      hex.value = native.value;
      setHex(hex.value);
    } else {
      updateColor();
    }
  });

  picker.addEventListener("click", (event) => {
    event.preventDefault();
    // Resolve named colors and rgb() values without changing the saved CSS.
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.fillStyle = picker.value;
    ctx.fillStyle = ink.value.trim();
    ctx.fillRect(0, 0, 1, 1);
    const rgb = ctx.getImageData(0, 0, 1, 1).data.slice(0, 3);
    hex.value = "#" + Array.from(rgb, n => n.toString(16).padStart(2, "0")).join("");
    editor.querySelector("#previousColor").style.backgroundColor = hex.value;
    settings.hidden = true;
    reset.disabled = submit.disabled = true;
    editor.hidden = false;
    editor.scrollTop = 0;
    help.textContent = colorHelp;
    setHex(hex.value);
    saturation.focus();
  });

  function finish(commit) {
    if (commit && accept.disabled) {
      return;
    }
    editor.hidden = true;
    settings.hidden = false;
    reset.disabled = submit.disabled = apply.disabled = false;
    if (commit) {
      picker.value = "#" + hex.value.replace(/^#/, "");
      picker.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      previewHeader();
    }
    picker.focus();
  }

  moreColors.addEventListener("click", () => {
    native.value = accept.disabled ? picker.value : "#" + hex.value.replace(/^#/, "");
    native.click();
  });
  editor.querySelector("#cancelColor").addEventListener("click", () => finish(false));
  accept.addEventListener("click", () => finish(true));
  // Commit the draft before the form's existing Apply handler reads the fields.
  apply.addEventListener("click", () => {
    if (!editor.hidden) {
      finish(true);
    }
  }, { capture: true });
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || (event.key === "Enter" && event.target === hex)) {
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === "Enter");
    }
  });
}

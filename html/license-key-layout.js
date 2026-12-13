"use strict";

(() => {
  const container = document.getElementById("licenseContainer");
  const keyField = document.getElementById("txtLicenseKey");
  const observer = new ResizeObserver(([entry]) => {
    const [{ inlineSize }] = entry.borderBoxSize;
    container.style.setProperty("--qf-license-key-width", `${inlineSize}px`);
  });
  observer.observe(keyField, { box: "border-box" });
})();

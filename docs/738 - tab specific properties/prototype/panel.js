const byId = id => document.getElementById(id);
const panel = byId("panel");
const form = byId("settings");
const fields = form.elements;
const tabs = document.querySelectorAll("nav button");
const saved = new Map();
let active;

const mail = [
  ["Alex Morgan", "Feedback on the latest build"],
  ["Jamie Chen", "Translation updates"],
  ["Mozilla", "Daily build available"],
  ["Sam Walsh", "Folder settings"],
  ["Support", "Re: Custom palette"],
  ["Chris Bell", "Template examples"],
  ["Jordan Lee", "Testing on Linux"]
];
for (const [sender, subject] of mail) {
  const row = document.createElement("div");
  const title = document.createElement("span");
  row.append(sender, title);
  title.textContent = subject;
  byId("messages").append(row);
}

function positionPanel() {
  const box = active.getBoundingClientRect();
  const center = box.left + box.width / 2;
  const left = Math.max(8, Math.min(box.left,
    innerWidth - panel.offsetWidth - 8));
  panel.style.left = left + "px";
  const gap = panel.classList.contains("captioned") ? 3 : 10;
  panel.style.top = box.bottom + gap + "px";
  panel.style.maxHeight = innerHeight - box.bottom - gap - 8 + "px";
  panel.style.setProperty("--tip", Math.max(14, Math.min(center - left - 7, panel.offsetWidth - 30)) + "px");
}

function updateFields() {
  for (const field of [fields.background, fields.ink, fields.picker]) {
    field.disabled = !fields.custom.checked;
  }
  fields.scheme.disabled = !fields.palette.checked;
  form.querySelector("output").value = "";
}

function openPanel(tab) {
  active = tab;
  tab.scrollIntoView({block: "nearest", inline: "nearest"});
  for (const item of tabs) {
    item.setAttribute("aria-expanded", String(item === tab));
  }
  byId("context").textContent = tab.textContent + "  ·  " + tab.dataset.category;
  byId("mailbox").textContent = tab.textContent;
  byId("folder").textContent = "　 " + tab.textContent;
  form.reset();
  for (const [name, value] of Object.entries(saved.get(tab) || {})) {
    const field = fields.namedItem(name);
    if (field.type === "checkbox") {
      field.checked = value;
    } else {
      field.value = value;
    }
  }
  updateFields();
  panel.hidden = false;
  form.querySelector(".scroll").scrollTop = 0;
  positionPanel();
  fields.sender.focus({preventScroll: true});
}

function closePanel() {
  panel.hidden = true;
  active.setAttribute("aria-expanded", "false");
  active.focus();
}

function applySettings() {
  const values = {};
  for (const field of fields) {
    if (field.name) {
      values[field.name] = field.type === "checkbox" ? field.checked : field.value;
    }
  }
  saved.set(active, values);
  active.style.backgroundColor = values.custom ? values.background : "";
  active.style.color = values.custom && values.background ? values.ink : "";
  form.querySelector("output").value = "Applied";
}

for (const tab of tabs) {
  tab.setAttribute("aria-controls", "panel");
  tab.onclick = () => openPanel(tab);
}
form.oninput = updateFields;
form.onreset = () => queueMicrotask(updateFields);
fields.picker.oninput = () => {
  fields.ink.value = fields.picker.value;
};
fields.ink.oninput = () => {
  if (/^#[0-9a-f]{6}$/i.test(fields.ink.value)) {
    fields.picker.value = fields.ink.value;
  }
};
byId("apply").onclick = applySettings;
byId("close").onclick = closePanel;
form.onsubmit = event => {
  event.preventDefault();
  applySettings();
  closePanel();
};
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !panel.hidden) {
    closePanel();
  }
});
window.addEventListener("resize", positionPanel);
document.querySelector("nav").addEventListener("scroll", positionPanel);
byId("presentation").onchange = event => {
  panel.classList.toggle("captioned", event.target.value === "window");
  positionPanel();
};
openPanel(tabs[2]);

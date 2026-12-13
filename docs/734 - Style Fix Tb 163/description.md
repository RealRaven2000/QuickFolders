QuickFolders 6.19.1 shows numerous layout regressions in its html settings tab on the official Thunderbird release 162.0. Font sizes, control spacing, and button styling change because Thunderbird blocks several of the shared stylesheets the settings page used to load. The screenshot and console log below are from that test.

<img width="1105" height="408" alt="image" src="https://github.com/user-attachments/assets/98e8ef3b-d36f-4d68-911c-8ac18af7d569" />

## What changed in Firefox and Gecko

Firefox 162 tightened access to built-in UI resources in Gecko. The patch for bug 2088635 removed package-wide content access for `toolkit/content` and moved the resources that still need to be exposed into an explicit allowlist. It also added an `IsTrustedUISource` check for loading internal `chrome://` and `resource://` resources from trusted UI, including privileged extensions shipped with Firefox. Mozilla described the change as primarily aimed at restricting access to active resources such as scripts and styles. [Mozilla's public regression report](https://bugzilla.mozilla.org/show_bug.cgi?id=2093072#c7)

QuickFolders Settings runs under a `moz-extension://` origin. In Thunderbird 162, Gecko rejects both direct stylesheet links from `options.html` and `@import` requests from QuickFolders stylesheets to Thunderbird's internal skin URLs. The console records denied requests for `in-content/common.css`, `preferences.css`, `variables.css`, `themeableDialog.css`, and `shared/layout.css`. A separate quickFilters test confirmed that Thunderbird 161 accepted the same `@import` for Thunderbird's shared `common.css` that Thunderbird 162 rejected. [quickFilters #412](https://github.com/RealRaven2000/quickFilters/issues/412)

## Impact on extension authors

This handicaps extension authors who want their settings pages to look and behave like Thunderbird's own. The shared styles used to supply fonts, theme variables, control borders, spacing, and other defaults. With those imports blocked, each add-on has to supply its own CSS, test it across themes, window sizes, and supported Thunderbird versions, and keep it in step as Thunderbird's UI changes. A documented, theme-aware stylesheet or set of design tokens for extension pages would give authors a supported way to keep that native look and feel. [Related report from the SmartTemplates and quickFilters maintainer](https://bugzilla.mozilla.org/show_bug.cgi?id=2093072#c19)


## Console log


```log
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/html/options.html?selectedTab=-1 may not load or link to chrome://global/skin/in-content/common.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/html/options.html?selectedTab=-1 may not load or link to chrome://messenger/skin/preferences/preferences.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/html/options.html?selectedTab=-1 may not load or link to chrome://messenger/skin/variables.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/html/options.html?selectedTab=-1 may not load or link to chrome://messenger/skin/shared/themeableDialog.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/html/options.html?selectedTab=-1 may not load or link to chrome://global/skin/in-content/common.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/html/options.html?selectedTab=-1 may not load or link to chrome://messenger/skin/preferences/preferences.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/html/options.html?selectedTab=-1 may not load or link to chrome://messenger/skin/variables.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/html/options.html?selectedTab=-1 may not load or link to chrome://messenger/skin/shared/themeableDialog.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/chrome/content/skin/qf-compatibility.css may not load or link to chrome://messenger/skin/shared/layout.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/chrome/content/quickfolders-layout.css may not load or link to chrome://messenger/skin/shared/variables.css.
Security Error: Content at moz-extension://9d3dd1b0-442d-43a1-ae33-a15dc1fac5ed/chrome/content/skin/quickfolders-options.css may not load or link to 
```

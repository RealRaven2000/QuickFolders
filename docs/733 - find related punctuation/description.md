# Find Related mail options for dealing with punctuation

Find Related Mails extracts text from the selected message and passes it to Thunderbird's Quick Filter. Punctuation can get in the way when the same words appear in a different order or with different separators. Some saved patterns still need literal punctuation, such as a hyphen in a project name.

### Behavior

- **Remove punctuation and symbols from extracted search terms** is a global setting under **Find related mails → Global options**. It is off by default. When enabled, QuickFolders treats punctuation and symbols as word separators and preserves letters, accents, and numbers. For example, `Taylor Taylor (Alex)` becomes `Taylor Taylor Alex`, which can match a message containing `Alex Taylor`.
- **Preserve punctuation in capture groups** is available on each saved pattern and is off by default. When global cleanup is enabled, this exception keeps punctuation written as an escaped literal inside the selected capture, such as `\[`, `\]`, or `\-`. Punctuation matched only by a wildcard or character class is still treated as a separator. Punctuation outside the selected capture is excluded when the search term is extracted.
- The per-rule checkbox saves as soon as it changes, and its state is restored when the rule is selected again. If the rule is already active on the toolbar, the next search uses the new value. When global cleanup is off, QuickFolders sends the extracted text to Quick Filter as captured.

### How to test

1. Open **QuickFolders Options → Find related mails** and select a saved pattern.
2. Set **Search Pattern** to the regular expression and **Search Group** to the capture group to use. Group `0` uses the complete match. Set the extraction and search fields, then click **Update** to save those edits or **Add** to create a rule.
3. Enable global cleanup if you want to search using words and numbers. Enable **Preserve punctuation in capture groups** on any saved rule that needs to keep escaped punctuation.
4. Select an email in the folder you want to search. Right-click **Find Related Mails** on the Current Folder Toolbar and choose the pattern. QuickFolders runs it and remembers it for the next toolbar click.

### Example

Select an email with the subject `[Honey-badgers] - Project #123!`. Use **Subject** as the extraction field and set **Search Group** to `1`. With both options enabled, the rule sends the following text to Thunderbird's Quick Filter.

| Search pattern | Quick Filter text |
| --- | --- |
| `(\[Honey[^\]]*\]).*\b\d{3}\b` | `[Honey badgers]` |
| `(\[Honey\-badgers\]).*\b\d{3}\b` | `[Honey-badgers]` |
| `\[(Honey[^\]]*)\].*\b\d{3}\b` | `Honey badgers` |

With the global option enabled and the per-rule checkbox cleared, the first two patterns both send `Honey badgers`.


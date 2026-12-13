Title
Settings: Add interactive help panel to find related mail tab


The Find related mails tab has two columns with similar checkboxes. The left column chooses where to extract the search term from the selected message. The right column chooses where Thunderbird's Quick Filter looks for that term in messages in the current folder. Explain that handoff below **Global options**, where users can read it while configuring a search.

### Behavior

- Explain extraction and filtering in two steps. Include short tips for testing a regular expression with the pencil button and choosing a capture group with **Search Group**. Group `0` uses the complete match.
- Hover over a help item or focus it with the keyboard to softly highlight its corresponding column or control. Hovering over a linked form heading or label also highlights the matching help text.
- Use one divider between the form and the help. Add a short hint beside the help title so users know they can hover over the text or a form label.
- Keep each help step in one localized message, with Markdown for its bold lead-in. The initial text is in the English catalog and serves as the fallback for other locales.

### How to test

1. Open **QuickFolders Options → Find related mails** and check that the two steps explain which fields supply the search term and which fields Quick Filter searches.
2. Hover over each help item, then over the corresponding column heading, **Search Pattern** label, or **Search Group** label. Check that the matching area lights up in each direction. Tab through the help items to check the keyboard highlights.
3. Try a narrower window and both themes. Check that the form and help remain readable and that hovering leaves the scroll position under the user's control.

Prototype files in the repository are `docs/find related enhancements/prototype/find-related-help.html` and `docs/find related enhancements/prototype/find-related-help.png`.

<img width="1280" height="850" alt="image" src="https://github.com/user-attachments/assets/b4b8f9fd-af5b-4f10-b8ee-6098f6c5aadd" />

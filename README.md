# Better Hotkeys

A free Chrome Manifest V3 extension that adds keyboard shortcuts for common tab operations.

## Install locally or download the code

Becuase this is still in development, you cannot download from the Chrome Extention Store yet. For now, either go to the [Better Hotkeys Repository](https://github.com/Highlighter56/BetterHotkeys), then **Code → Download ZIP** (make sure to unzip once downloaded), or you can clone it:

```sh
git clone https://github.com/Highlighter56/BetterHotkeys.git
```
Next:

1. Open `chrome://extensions`.b
2. Enable **Developer mode** (Top Right).
3. Select **Load unpacked** (Top Left).
4. Choose this repository folder.

Now you have successfully installed Better Hotkeys!

---

Chrome allows each extension to set up to four suggested shortcuts by default. These commands are preassigned (macOS uses the Option equivalents):
* Display Popup - - - - - - - - - - - Alt+Shift+M
* Duplicate - - - - - - - - - - - - - - Alt+Shift+D
* Group/Ungroup - - - - - - - - - - Alt+Shift+G
* Open tab(s) in New Window - - Alt+N


On macOS, use Option+Shift+M to open the popup. To set other commands, either open the popup and hit **Configure in Chrome**, or go to `chrome://extensions/shortcuts`.

Then find the section titled Better Hotkeys, and customize as you wish. After this update, Chrome may reset customized shortcuts because the internal command names changed; verify them here.

## Commands

To see my recommended keybinds, open **Display Popup**, then enable **Display Recommended Commands**. Suggestions are shown in gray and adapt to the detected operating system (Option/Command on macOS, Alt/Ctrl elsewhere).

| Command | Description |
| --- | --- |
| Display Popup | Displays a pop up menu in chrome that shows the currently set commands, links to `chrome://extentions/shortcuts`, and displays some minor settings |
| Focus Chrome | Make sure to **Set Scope to Global**, otherwise this command will not work as intended<br> If chrome is opened, will bring it into focus. If multiple chrome tabs are open, it will cycle through. If you enable show temporary tab, then a temporary tab will flash on the newly focused window |
| Duplicate | Duplicates the activate tab(s) |
| Move Tab(s) to New Window | Moves the activate tab(s) to a new chrome window |
| Pin/Unpin | Toggles whether a tab is Pinned or Unpinned |
| Toggle Split View | Toggles Split View for the active tab and a compatible neighbor, or pairs exactly two highlighted tabs. If the active tab is already in Split View, it unsplits it. More than two highlighted tabs do nothing <br> Requires Chrome 155+ and does nothing on unsupported versions. |
| Group/Ungroup Tabs | If called on a group of tabs that are not currenlty gruoped, will group them. <br> If called while the active tab is already part of a group, will ungroup them |
| Expand/Collapse Group | If called while the active tab is inside a group, will toggle whether a group is Collapsed or Expanded <br> If called outside a group, nothing will happen |
| Activate Right/Left | Activates the tab to right/left of the currenlty active tab |
| Highlight Right/Left | Highlights the currnet tab, and the tab to the Right/Left. <br> Can be called multipel times to highlight many tabs |
| Move Tab(s) Right/Left | Moves the active tab(s) to the Right/Left |
| Move Tab(s) to Next/Previous Window | Moves the active tab(s) between existing chrome windows |
---

## Popup Menu Settings

| Setting | Description |
| --- | --- |
| Configure in Chrome | When clicked, will open the web page Chrome Extention Shortcuts (where you set keybinds for the extention) |
| Show Menu on Group | When Enabled, displays a menu allowing you to set the name and color of the newly created Groups |
| Confirm Before Ungroup | When Enabled, asks the user to confirm before Ungrouping a set of tabs |
| Show Temporary Tab | If enabled, a temporary tab will open in the newly focused window to indicate which window just received focus. You can adjust how long the tab stays open using the slider. If disabled, minimal visual indication will be displayed when Focus Chrome is triggered. |

## Modifying the extension

The extension has three main areas:

- `manifest.json` declares permissions, commands, descriptions, and icons.
- `scripts/background.js` receives commands and performs tab/window operations.
- `pages/` contains the settings page and group customization dialog.

To add a command, add its manifest declaration, add a matching handler in
`scripts/background.js`, and verify it in `chrome://extensions/shortcuts`.
The settings page reads command descriptions and suggested shortcuts directly
from `manifest.json`, so user-facing command labels only need to be updated
there. Keep extension pages free of inline scripts because Manifest V3's CSP
requires external JavaScript files.

## License

Better Hotkeys is licensed under the [MIT License with the Commons Clause](./LICENSE). You are free to use and modify, but can not sell in any way.

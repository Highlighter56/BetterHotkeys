# Better Hotkeys

A free Chrome Manifest V3 extension that adds keyboard shortcuts for common tab operations.

## Install locally or download the code

Becuase this is still in development, you cannot download from the Chrome Extention Store yet. For now, either go to the [Better Hotkeys Repository](https://github.com/Highlighter56/BetterHotkeys), then **Code → Download ZIP** (make sure to unzip once downloaded), or you can clone it:

```sh
git clone https://github.com/Highlighter56/BetterHotkeys.git
```
Next:

1. Open `chrome://extensions`.
2. Enable **Developer mode** (Top Right).
3. Select **Load unpacked** (Top Left).
4. Choose this repository folder.

Now you have successfully installed Better Hotkeys!

---

Chrome allows each extention to set a max of 4 keybinds by default. Upon instalation, these commands will already be set:
* Display Popup - - - - - - - - - - - Alt+Shift+M
* Duplicate - - - - - - - - - - - - - - Alt+Shift+D
* Group/Ungroup - - - - - - - - - - Alt+Shift+G
* Open tab(s) in New Window - - Alt+N


To set the rest of the commands, either run **Display Popup** (press Alt+Shift+M) and then hit **Configure in Chrome**, or go to `chrome://extensions/shortcuts`. 

Then find the section titled Better Hotkeys, and customize as you wish.

## Commands

To see my recommended keybinds, run **Display Popup** (Alt+Shift+M), then enable **Display Recommended Commands**. My suggestions for each command will now appear in gray text on the bottom right of each commands bubble.

| Command | Description |
| --- | --- |
| Display Popup | Displays a pop up menu in chrome that shows the currently set commands, links to `chrome://extentions/shortcuts`, and displays some minor settings |
| Focus Chrome | Make sure to **Set Scope to Global**, otherwise this command will not work as intended<br> If chrome is opened, will bring it into focus. If multiple chrome tabs are open, it will cycle through |
| Duplicate | Duplicates the activate tab(s) |
| Move Tab(s) to New Window | Moves the activate tab(s) to a new chrome window |
| Pin/Unpin | Toggles whether a tab is Pinned or Unpinned |
| Group/Ungroup Tabs | If called on a group of tabs that are not currenlty gruoped, will group them. <br> If called while the active tab is already part of a group, will ungroup them |
| Expand/Collapse Group | If called while the active tab is inside a group, will toggle whether a group is Collapsed or Expanded <br> If called outside a group, nothing will happen |
| Activate Right/Left | Activates the tab to right/left of the currenlty active tab |
| Highlight Right/Left | Highlights the currnet tab, and the tab to the Right/Left. <br> Can be called multipel times to highlight many tabs |
| Move Tab(s) Right/Left | Moves the active tab(s) to the Right/Left |
| Move Tab(s) to Next/Previous Window | Moves the activate tab(s) between existing chrome windows |
---

## Popup Menu Settings

| Setting | Description |
| --- | --- |
| Configure in Chrome | When clicked, will open the web page Chrome Extention Shortcuts (where you set keybinds for the extention) |
| Show Menu on Group | When Enabled, displays a menu allowing you to set the name and color of the newly created Groups |
| Confirm Before Ungroup | When Enabled, asks the user to confirm before Ungrouping a set of tabs |
| Display Recommended Commands | When Enabled, will display my recomended keybinds for each command in the pop up menu |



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

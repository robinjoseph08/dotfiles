# Local setup notes

## Backtick prefix

Robin uses a backtick (`) as a tmux-style prefix, matching the herdr TUI
config in `~/.dotfiles/herdr.toml`. The app has no prefix setting, so it's
done with the `prefix` mod (`mods/prefix/`), adapted from
herdrdev/herdr-layout-examples `tmux-prefix`.

- `keys.json` binds `` ` `` in the `terminal` section to `mod.open:prefix`,
  and in `mod:prefix` to `prefix.send-prefix` (so pressing it twice types a
  literal backtick). It's only bound in `terminal`, not `global`, so
  backticks still type normally in text fields like the palette and dialogs.
- The bindings follow the herdr TUI defaults, plus Robin's `%` (split right)
  and `"` (split down). Edit `BINDINGS` and `CHEATSHEET` in
  `mods/prefix/main.js` together.
- `keys.json` is no longer the stock file, so new default shortcuts from
  app updates have to be added by hand.
- `keys.json`, this file and `mods/prefix/` are symlinks into
  `~/.dotfiles/herdr-app/`, set up by `~/.dotfiles/setup.sh`. The app only
  notices `keys.json` edits made through the `~/.config/herdr-app` path; an
  edit made directly in `~/.dotfiles` (or a `git pull`) needs an app restart.
  The prefix mod reloads each time its popup opens.

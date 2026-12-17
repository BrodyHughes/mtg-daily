# MTG Daily

Three daily Magic games: Mystery Card, Salt and Popularity. A static site with no backend.

- `pnpm dev` runs it locally.
- `pnpm data` downloads the latest MTGJSON data and adds puzzles up to 365 days ahead. Existing days never change. Add `--cached` to skip the download.
- `pnpm test`, `pnpm build` and `pnpm lint` check it.
- `pnpm pages` builds the site and publishes it to GitHub Pages.

"New card" and "New list" deal random rounds in the browser. They aren't saved and don't count toward streaks.

The popularity cutoffs are at the top of `src/lib/puzzle.ts`.

Don't call EDHREC or Scryfall's API, and don't crop, cover or alter card images. Their terms don't allow it.

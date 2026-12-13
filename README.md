# Problemarium

A free, open-source, local-first browser workspace for chess problem composers, built on [FEN Tool](https://github.com/MuTsunTsai/fen-tool).

Problemarium combines an interactive orthodox and fairy-chess board editor and the WebAssembly [Popeye](https://github.com/thomas-maeder/popeye) solver with a personal composition library, collections, named version checkpoints, and side-by-side position comparison—stored locally in your browser with no backend or account required.

## Features

### Personal Composition Library
- Create, edit, duplicate, rename, and delete compositions stored locally in IndexedDB (via Dexie.js).
- Organise problems into collections and filter by stipulation, tags, status (`Draft`, `Final`, `Published`), and date.
- Grid and list views with live diagram thumbnails and one-click JSON backup reminders.

### Version History & Comparison
- Automatic draft saving without cluttering your checkpoint history.
- Save named checkpoints with notes and inspect miniature board previews.
- Side-by-side comparison between any two checkpoints or against the live working draft, highlighting added, removed, and moved pieces as well as stipulation, metadata, Popeye input, and solution differences.
- Non-destructive checkpoint restoration.

### Chessboard Editor & Solvers
- Drag-and-drop board editing with Undo/Redo, board transformations (Shift, Rotate, Mirror, Swap Colours), and Play/Record mode (normal, passing moves, and retro).
- Unified **Standard** and searchable **Fairy** piece selector supporting white, black, and neutral pieces, FFEN syntax, and YACPDB notation.
- **Popeye (WebAssembly)** solver with interactive solution playback, alongside **Stockfish** and **Syzygy** tablebase analysis.

### Import & Export
- Import Olive (`.olv`) collections with multi-problem previews, metadata preservation, and collection targeting.
- Import and restore Problemarium `.json` backups and individual compositions with full version histories (see [LIBRARY_BACKUP_FORMAT.md](LIBRARY_BACKUP_FORMAT.md)).
- Import `.pgn` files and look up problems via **PDB** and **YACPDB**.
- Export PNG diagrams, FEN strings, `.olv` files, `.json` backups, and interactive Popeye solution embeds.

## Development

```bash
npm install
npm run dev      # Start development server
npm test         # Run unit tests (Rstest)
npm run build    # Build FontAwesome subset & production bundle into docs/
npm run lint     # Run ESLint
```

## Deployment

Problemarium builds as a static site into `docs/` and can be deployed directly to Vercel (see `vercel.json`) or any static host.

## Acknowledgements & License

- Built on [FEN Tool](https://github.com/MuTsunTsai/fen-tool) by Mu-Tsun Tsai (MIT License).
- Integrates [Popeye](https://github.com/thomas-maeder/popeye), [Stockfish.js](https://github.com/nmrugg/stockfish.js), and [Lichess Syzygy Tablebase API](https://github.com/lichess-org/lila-tablebase).
- Licensed under the [MIT License](LICENSE.md).

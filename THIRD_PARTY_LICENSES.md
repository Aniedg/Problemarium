# Third-Party Licenses & Notices

Problemarium is built on **FEN Tool** (MIT License) and bundles or depends on third-party libraries, WebAssembly solvers, fonts, and chess piece assets. This document records verified license terms, binary provenance, required notices, and unresolved licensing questions.

---

## 1. Upstream Application Base

| Component | Author / Organisation | Source | License | Status |
| :--- | :--- | :--- | :--- | :--- |
| **FEN Tool** | Mu-Tsun Tsai | https://github.com/MuTsunTsai/fen-tool | MIT | Satisfied (`LICENSE.md` preserves original notice; deployed to `docs/LICENSE.md`) |

---

## 2. Solvers & WebAssembly Modules (Redistributed in `docs/`)

### 2.1 Popeye (`lib/popeye/py.js`, `lib/popeye/py.wasm`)

- **Upstream:** Popeye by Thomas Maeder and contributors (`https://github.com/thomas-maeder/popeye`)
- **Version observed in binary:** `Popeye wasm-32Bit v4.87`
- **License:** GNU General Public License v2.0 — full text included at [`lib/popeye/LICENSE`](lib/popeye/LICENSE) and published at `/licenses/popeye-LICENSE.txt`.
- **Integration:** Runs in an isolated Web Worker (`src/app/modules/popeye.js`) via Emscripten virtual filesystem (`/test.inp`) and `postMessage` text streams.
- **Checksums (SHA-256):**
  - `lib/popeye/py.js`: `63ae4c17b1a64e7f437038d32a6d9d71bb3bc48baa2aaca65764f88b9dc4bd1d`
  - `lib/popeye/py.wasm`: `acf047703f745b49630050b1411282c6f1aa9af717c0ac776f06b8eb8960d258`
- **Unresolved GPL-2.0 §3 item:** Inherited prebuilt from FEN Tool (`MuTsunTsai/fen-tool`). The exact C source archive, upstream commit SHA, and Emscripten build flags used to compile `py.js` / `py.wasm` are not present in this repository. A reproducible Emscripten build process from a pinned `thomas-maeder/popeye` release is documented in [`lib/popeye/BUILD.md`](lib/popeye/BUILD.md) (published at `/licenses/popeye-BUILD.md`).

### 2.2 Stockfish.js v19.0.1 (`lib/stockfish/stockfish-19*.js`, `*.wasm`)

- **Upstream:** `nmrugg/stockfish.js` v19.0.1 (`https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1`), based on Stockfish (`https://github.com/official-stockfish/Stockfish`).
- **Source archive:** `https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.1.tar.gz`
- **Embedded notice:** `Stockfish.js 19 (c) 2026, Chess.com, LLC` / `Based on Stockfish (c) T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors.`
- **License:** GNU General Public License v3.0 — full text included at [`lib/stockfish/LICENSE`](lib/stockfish/LICENSE) and published at `/modules/stockfish/LICENSE` and `/licenses/stockfish-LICENSE.txt`.
- **Integration:** Runs in an isolated Web Worker (`src/app/tools/stockfish.js`) via UCI text commands (`postMessage`).
- **Exact modifications:** `stockfish-19.js` and `stockfish-19-single.js` prepend one line at line 1 (`addEventListener("unhandledrejection", e=>{throw new Error(e.reason)});`), preserved in [`lib/stockfish/stockfish-unhandledrejection.patch`](lib/stockfish/stockfish-unhandledrejection.patch) (published at `/licenses/stockfish-unhandledrejection.patch` and `/modules/stockfish/stockfish-unhandledrejection.patch`); the `.wasm` files are unmodified. Documented in [`lib/stockfish/README.md`](lib/stockfish/README.md) (published at `/modules/stockfish/README.md` and `/licenses/stockfish-README.md`).
- **Checksums (SHA-256):**
  - `stockfish-19.js`: `6fc5aeb23a02594b3d3f457ccd002559b2df1ea57770d92f450b7fa9c286445f`
  - `stockfish-19.wasm`: `a599d78d72e0722d8895be84aca8b492d12e8bba3cdfcbcbc4a64017888c6667`
  - `stockfish-19-single.js`: `686cf339e571ac01a49b26e92a4a49441f1e5fe823cf7d929ef1b31b0214ff24`
  - `stockfish-19-single.wasm`: `991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740`
- **Corresponding source note (GPL-3.0 §6):** Upstream source is `nmrugg/stockfish.js` v19.0.1 with the documented 1-line JS change above. To ensure full GPL-3.0 §6 compliance without relying on external links remaining available, consider mirroring/pinning the exact source tarball alongside releases.

### 2.3 Olive `.olv` Format Support (`src/app/tools/popeye/olive.ts`)

- Independent TypeScript YAML parser/exporter built on `yaml` (ISC) and FEN Tool utilities. No GPL source code from `dturevski/olive-gui` is copied into Problemarium.

---

## 3. Runtime npm Dependencies (Bundled into `docs/`)

| Package | Version | Author / Organisation | Repository | License |
| :--- | :--- | :--- | :--- | :--- |
| `vue` | ^3.5.47 | Evan You | https://github.com/vuejs/core | MIT |
| `vue-i18n` | ^11.4.29 | Kazuya Kawaguchi | https://github.com/intlify/vue-i18n | MIT |
| `vue-slicksort` | ^2.0.5 | Jordan Simonds | https://github.com/Jexordexan/vue-slicksort | MIT |
| `bootstrap` | ^5.3.9 | The Bootstrap Authors | https://github.com/twbs/bootstrap | MIT |
| `workbox-precaching` | ^7.4.1 | Google's Web DevRel & Aurora Teams | https://github.com/googlechrome/workbox | MIT |
| `workbox-routing` | ^7.4.1 | Google's Web DevRel & Aurora Teams | https://github.com/googlechrome/workbox | MIT |
| `workbox-strategies` | ^7.4.1 | Google's Web DevRel & Aurora Teams | https://github.com/googlechrome/workbox | MIT |
| `chess.js` | 1.2.0 | Jeff Hlywa | https://github.com/jhlywa/chess.js | BSD-2-Clause |
| `dexie` | ^4.4.7 | David Fahlander | https://github.com/dexie/Dexie.js | Apache-2.0 |
| `yaml` | 2.9.1 | Eemeli Aro | https://eemeli.org/yaml/ | ISC |
| `@fortawesome/fontawesome-free` | ^7.3.1 | The Font Awesome Team | https://github.com/FortAwesome/Font-Awesome | CC-BY-4.0 (icons), SIL OFL-1.1 (fonts), MIT (code) |

---

## 4. Bundled Chess Piece Sets & Fonts

All 8 chess piece sprite sets (`src/public/assets/x1/*.png` and `x2/*.png`) and the Twemoji flag font subset (`src/app/fonts/twemoji.*`) were inherited from FEN Tool without local license files or provenance metadata in the repository. Upstream investigation indicates:

| Asset Set | Upstream Attribution (External) | Known / Reported Terms | Status in This Repository |
| :--- | :--- | :--- | :--- |
| **`alpha`** | Eric Bentzen (*En Passant*) | Traditionally distributed as freeware/shareware **for personal, non-commercial use** (commercial use requires author permission/fee) | **Unverified / Restrictive risk** — not an OSI open-source license |
| **`1echecs`** | Christian Poisson | Legacy freeware chess font; standalone redistribution license varies across archives | **Unverified** — no local permission/license file |
| **`goodCompanion`** | Legacy chess diagram font | Widely treated as freeware for chess diagrams, but lacks formal open-source license metadata | **Unverified** — no local permission/license file |
| **`merida`** | Armando Hernandez Marroquin | Freeware for the chess community with credit & original readme conditions | **Unverified** — original readme/terms not bundled locally |
| **`kilfiger`** | James Kilfiger | Reportedly distributed under **SIL OFL-1.1** | **Needs local OFL notice verification** |
| **`mpchess`** | Maxime Chupin (`mpchess`) | **GPL-3.0+** / LPPL | **Needs license text & notice** if redistributed |
| **`skak`** | Ulrik Vieth / CTAN `skak` | **LPPL** (LaTeX Project Public License) | **Needs LPPL notice verification** |
| **`symbol`** | Marker sprites (`c`, `x`, `s`, `t`, `a`, `d`) | Origin/author not documented in FEN Tool | **Unverified** |
| **`twemoji.ttf` / `twemoji.woff2`** | Twemoji / Twemoji COLR (`U+1F1E6-1F1FF`) | Upstream Twemoji artwork is **CC-BY-4.0**; code is **MIT** | **Needs attribution/license notice verification** |
| **Problemarium Knight Icon** | Problemarium Contributors (`src/public/assets/icon/`) | **MIT** | Original to Problemarium |

> **Recommendation:** Until the provenance and redistribution permissions of `alpha`, `1echecs`, `goodCompanion`, `merida`, and `symbol` are confirmed with their authors or replaced with cleanly licensed open-source sets (e.g. OFL/CC0/MIT/BSD sets), treat those legacy sprite sheets as **not verified for unrestricted open-source redistribution**.

---

## 5. External Runtime APIs (Not Bundled)

- **Lichess Syzygy Tablebase API** (`https://tablebase.lichess.org/`)
- **PDB** (`https://pdb.dieschwalbe.de/`) & **YACPDB** (`https://www.yacpdb.org/`)

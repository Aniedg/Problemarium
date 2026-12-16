# Stockfish

- **Current version:** [Stockfish.js](https://github.com/nmrugg/stockfish.js) v19.0.1 ([release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1)), based on [Stockfish](https://github.com/official-stockfish/Stockfish)
- **License:** GNU General Public License v3.0 (see [`LICENSE`](./LICENSE))
- **Embedded copyright notice:** `Stockfish.js 19 (c) 2026, Chess.com, LLC` / `Based on Stockfish (c) T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors.`

The full (non-lite) engines are included in both multi-threaded and single-threaded flavors:

- `stockfish-19.js` / `stockfish-19.wasm`
- `stockfish-19-single.js` / `stockfish-19-single.wasm`

## Exact Source Modifications & Corresponding Source (GPL-3.0 §6)

- **Upstream source archive:** `https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.1.tar.gz` (see also `https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1`)
- **Patch file:** [`stockfish-unhandledrejection.patch`](./stockfish-unhandledrejection.patch)

Compared to the upstream `nmrugg/stockfish.js` v19.0.1 release assets, both JavaScript worker entrypoints (`stockfish-19.js` and `stockfish-19-single.js`) have the following single-line modification prepended at line 1:

```js
addEventListener("unhandledrejection", e=>{throw new Error(e.reason)});
```

No modifications were made to `stockfish-19.wasm` or `stockfish-19-single.wasm`.

**Written Offer (GPL-3.0 §6):** The complete corresponding source code for this Stockfish.js distribution consists of the `nmrugg/stockfish.js` v19.0.1 source archive above together with [`stockfish-unhandledrejection.patch`](./stockfish-unhandledrejection.patch) and the build instructions in the upstream repository (`README.md` / `build.js`).

## Binary Checksums (SHA-256)

- `stockfish-19.js`: `6fc5aeb23a02594b3d3f457ccd002559b2df1ea57770d92f450b7fa9c286445f`
- `stockfish-19.wasm`: `a599d78d72e0722d8895be84aca8b492d12e8bba3cdfcbcbc4a64017888c6667`
- `stockfish-19-single.js`: `686cf339e571ac01a49b26e92a4a49441f1e5fe823cf7d929ef1b31b0214ff24`
- `stockfish-19-single.wasm`: `991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740`

Since v16.1, the NNUE network is embedded in the `.wasm` file
(which is why each one is about 99MB), and the `.js` file loads the `.wasm` file next to it with the same name.
Users only download the flavor their browser can run (see `getStockfishFiles()` in `src/app/meta/stockfish.ts`);
the download size and progress are computed from the file sizes at build time.

To update:

1. Download the four files from the release assets
   (e.g. `gh release download <tag> -R nmrugg/stockfish.js -p "stockfish-<ver>.*" -p "stockfish-<ver>-single.*"`),
   and verify them against the SHA-256 digests on the release page.
2. Add this line to the beginning of both js files:

   ```js
   addEventListener("unhandledrejection", e=>{throw new Error(e.reason)});
   ```

3. Update `STOCKFISH_VERSION` in `src/app/meta/stockfish.ts`.
   Users who have downloaded an older version will be asked to download again,
   and the service worker will remove the old files from the cache.
4. Update the `stockfish.analyze` text in every locale file, and the version in every README.

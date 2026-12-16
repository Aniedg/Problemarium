# Popeye WebAssembly Module

- **Upstream project:** Popeye (`https://github.com/thomas-maeder/popeye`)
- **Detected version string in binary:** `Popeye wasm-32Bit v4.87`
- **License:** GNU General Public License v2.0 (see [`LICENSE`](./LICENSE))
- **Origin in this repository:** Inherited prebuilt from [FEN Tool](https://github.com/MuTsunTsai/fen-tool/tree/main/lib/popeye)

## Binary Checksums (SHA-256)

- `py.js`: `63ae4c17b1a64e7f437038d32a6d9d71bb3bc48baa2aaca65764f88b9dc4bd1d`
- `py.wasm`: `acf047703f745b49630050b1411282c6f1aa9af717c0ac776f06b8eb8960d258`

## Corresponding Source & Build Provenance Note (GPL-2.0 §3)

These prebuilt Emscripten artifacts (`py.js`, `py.wasm`) were inherited from FEN Tool without the corresponding C source archive, exact upstream commit hash, or Emscripten build flags (`emcc` options, stack size settings, etc.) in the repository.

For full GPL-2.0 §3 compliance when redistributing compiled binaries/WebAssembly, this module should either be rebuilt from a pinned `thomas-maeder/popeye` release with documented build instructions in-repo or accompanied by the exact corresponding source archive used to generate these binaries.

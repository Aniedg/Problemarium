# Reproducible Popeye WebAssembly Build Guide

The bundled `lib/popeye/py.js` and `lib/popeye/py.wasm` artifacts were inherited prebuilt from `MuTsunTsai/fen-tool`. Inspection of the binaries shows:

- **Version string in `py.wasm`:** `Popeye wasm-32Bit v4.87`
- **Wrapper runtime (`py.js`):** Emscripten modularized ES6 Web Worker build (`ENVIRONMENT=worker`, `FS`, `callMain`)
- **Stack requirement (`src/app/tools/popeye/bridge.ts`):** `8MB` WASM stack size (`-sSTACK_SIZE=8MB`)

Because the exact upstream commit and Emscripten compiler flags used by `MuTsunTsai/fen-tool` are not recorded in this repository, the following reproducible build process can be used with a pinned `thomas-maeder/popeye` release and `emsdk` (Emscripten) to produce a verifiable GPL-2.0-compliant build:

```bash
# 1. Clone a pinned Popeye release (e.g. v4.87 or latest release tag)
git clone --depth 1 --branch v4.87 https://github.com/thomas-maeder/popeye.git popeye-src
cd popeye-src

# 2. Activate Emscripten SDK (emsdk)
# source /path/to/emsdk/emsdk_env.sh

# 3. Compile Popeye C sources to WebAssembly for Web Worker execution
emcc *.c -O3 \
  -sMODULARIZE=1 \
  -sEXPORT_ES6=1 \
  -sENVIRONMENT=worker \
  -sALLOW_MEMORY_GROWTH=1 \
  -sSTACK_SIZE=8MB \
  -sEXPORTED_FUNCTIONS=_main \
  -sEXPORTED_RUNTIME_METHODS=FS,callMain \
  -o py.js
```

When redistributing the resulting `py.js` and `py.wasm`, archive and publish the exact `popeye-src` tarball and build script alongside the `GPL-2.0` `LICENSE` file to satisfy GPL-2.0 §3.

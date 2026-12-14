# APEXLANE third-party notices

This inventory covers the third-party code and embedded font shipped with the browser application. Dependencies listed under a bundle share that bundle's artifact hash. The linked files contain the complete copyright and license notices.

| Component | Version | Copyright | License | Upstream |
| --- | --- | --- | --- | --- |
| Three.js, including CSS2DRenderer | r186 | 2010–2026 three.js authors | [MIT](licenses/three.txt) | [Three.js r186](https://github.com/mrdoob/three.js/tree/r186) |
| Earcut, bundled in Three.js | 3.0.2 | 2024 Mapbox | [ISC](licenses/earcut.txt) | [Three.js vendored source](https://github.com/mrdoob/three.js/blob/r186/src/extras/lib/earcut.js), [Earcut v3.0.2](https://github.com/mapbox/earcut/tree/v3.0.2) |
| PeerJS | 1.5.4 | 2015 Michelle Bu and Eric Zhang | [MIT](licenses/peerjs.txt) | [PeerJS v1.5.4](https://github.com/peers/peerjs/tree/v1.5.4), [published browser bundle](https://cdn.jsdelivr.net/npm/peerjs%401.5.4/dist/peerjs.min.js) |
| peerjs-js-binarypack, bundled in PeerJS | 2.1.0 | 2012 Eric Zhang | [MIT](licenses/peerjs-js-binarypack.txt) | [Published package](https://www.npmjs.com/package/peerjs-js-binarypack/v/2.1.0) |
| webrtc-adapter, bundled in PeerJS | 9.0.1 | 2014 The WebRTC project authors and 2018 The adapter.js project authors | [BSD-3-Clause](licenses/webrtc-adapter.txt) | [Published package](https://www.npmjs.com/package/webrtc-adapter/v/9.0.1) |
| sdp, bundled in PeerJS | 3.2.0 | 2017 Philipp Hancke | [MIT](licenses/sdp.txt) | [Published package](https://www.npmjs.com/package/sdp/v/3.2.0) |
| EventEmitter3, bundled in PeerJS | 4.0.7 | 2014 Arnout Kazemier | [MIT](licenses/eventemitter3.txt) | [Published package](https://www.npmjs.com/package/eventemitter3/v/4.0.7) |
| Archivo, embedded regular-style variable WOFF2 | 2.001 | 2020 The Archivo Project Authors | [SIL OFL 1.1](licenses/archivo.txt) | [Archivo project](https://github.com/Omnibus-Type/Archivo), [Google Fonts distribution](https://github.com/google/fonts/tree/main/ofl/archivo) |

## Distributed artifact SHA-256

| Artifact | SHA-256 |
| --- | --- |
| `libs/three.bundle.js` | `9ff3d7a095dfd46012bbb01c48589fa0158e264d16c5a9ae262819def898df1b` |
| `libs/peerjs.min.js` | `ad5d8870d1e389914f9cba8d35be313c4327c69ee0a221e482e9bf7621136fe5` |
| `css/fonts.css` | `3f6b90245186c59b12d24f723b248111603d009ad53f1965ad02f060f4324657` |
| Decoded Archivo WOFF2 in `css/fonts.css` | `8f704806dbedeaaeca334b11ec348bc3ac3a439d6431544b3afb54f534ee4967` |

Three.js reports revision 186 at runtime. The combined bundle also contains CSS2DRenderer. Its original bundler inputs and npm patch level are unrecorded. PeerJS matches the published 1.5.4 browser bundle byte-for-byte. Its [published source map](https://cdn.jsdelivr.net/npm/peerjs%401.5.4/dist/peerjs.min.js.map) identifies the four bundled dependencies, whose versions are recorded by the [release lockfile](https://github.com/peers/peerjs/blob/v1.5.4/package-lock.json). Archivo's copyright and version come from the embedded font's OpenType name table. The original WOFF2 download URL and subsetting command were not recorded.

For the logos, wordmarks and icons, see the separate [branding provenance](docs/BRANDING-PROVENANCE.md).

# Encryption Explorer

An interactive history of encryption in eight machines: Caesar, substitution, Vigenère, the one-time pad, DES, RSA, AES and post-quantum cryptography. You run each cipher step by step, then switch sides and break it.

For learning only. In real systems use Web Crypto or another vetted library. Times to break are rough teaching estimates.

Live site: <https://ronpicard.github.io/encryption-explorer-web-app/>

## What is in it

| Topic | Machine | Break it |
| --- | --- | --- |
| Caesar | Brass wheel you turn by hand | Try all 26 shifts, scored against English |
| Substitution | Letter wires you can swap | Letter counts, then a hill climb that reads the message |
| Vigenère | Tableau with a repeating keyword | Find the keyword length, then each letter |
| One-time pad | Message XOR pad, bit by bit | Reuse a pad and slide two pictures into view, or guess a word |
| DES | 16 Feistel rounds with real values, one-bit flip | Real key search in the browser, with most key bits given |
| RSA | Key generation, encryption and decryption on a number ring | Trial division, and the period behind Shor's algorithm |
| AES | The 4×4 state after every operation, one-bit flip | ECB against CTR on a picture |
| Post-quantum | Learning with errors on small numbers | Nearest point in a lattice with good and bad arrows |

Every topic also has its story (who, where, when), the maths, code you can edit and run, notes on its security, and a place on the globe. The ciphers can be ordered by time or by strength.

## Controls

- Pick a cipher on the rail, then **Machine**, **Break it** or **Globe**.
- Drag the Caesar wheel, the lattice point or the globe. Click tiles, bits, bytes and table rows.

| Key | Action |
| --- | --- |
| `Space` | Play or pause |
| `←` `→` | Step back or forward |
| `R` | Restart |
| `1` to `8`, `[` `]` | Choose a cipher |
| `M` `B` `G` | Machine, Break it, Globe |
| `?` | Guide |
| `Ctrl`/`Cmd` + `Enter` | Run the code being edited |

Links such as `#aes/attack` open a topic and view directly.

## Run

Needs Node 22 or later.

```bash
npm ci
npm run dev
```

## Test

```bash
npm test
npm run lint
npm run build
```

The tests check the ciphers against published vectors (FIPS 197 for AES, a standard DES example) and Node's OpenSSL, and check that the attacks recover the sample keys. GitHub Actions runs the same three commands.

## Deploy

```bash
npm run deploy
```

[`scripts/deploy.mjs`](scripts/deploy.mjs) builds with the repository name as the base path and pushes `dist/` to the `gh-pages` branch. In the repository settings, Pages must use **Deploy from a branch**, `gh-pages`, `/ (root)`.

## Code map

- `src/crypto/`: the ciphers and attacks, with no browser code
- `src/machines/`: one interactive view per cipher
- `src/ui/`: rail, side panel, globe, playback and shared controls
- `src/cryptoTopics.js`, `src/snippets.js`: text and sample programs
- `src/sandbox.js`: runs edited code in a worker inside a sandboxed frame, with no network and a two-second limit

Built with React, Vite, three.js and react-three-fiber. Land outlines come from [Natural Earth](https://www.naturalearthdata.com/) (public domain) via [world-atlas](https://github.com/topojson/world-atlas) (ISC). Inter and Outfit are used under the SIL Open Font License.

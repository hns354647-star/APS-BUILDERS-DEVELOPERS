# APS Builders & Developers

A static architectural portfolio with an animated elevation, an interactive floor plan, a scroll-driven WebGL courtyard house, project sheets and the APS B&D footer.

## Run locally

From this extracted folder, start a local server with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open **http://127.0.0.1:8000/**. On Windows, you can substitute `py` for `python`. Open **http://127.0.0.1:8000/#signature** to go directly to the closing wordmark.

## Edit the site

| File | Contents |
| --- | --- |
| `dist/index.html` | Page structure, main copy, inline drawings and footer lettering |
| `dist/app.js` | Project data, details, filters and navigation |
| `dist/arrival.js` | Opening drawing, drafting rulers and ticker |
| `dist/sequence.js` | Floor-plan and scroll sequencing |
| `dist/folio-scenes.js` | Studio logo and portfolio motion |
| `dist/field-studies.js` | Pinned process model and role-specific studio studies |
| `dist/house-model.js` | WebGL house geometry and renderer |
| `dist/motion.js` | Model stages and shared animation loop |
| `dist/signature.js` | Footer ink animation and touch interaction |
| `dist/*.css` | Site layout, typography, responsive rules and motion styling |
| `dist/assets/` | APS mark, architecture imagery and drawing assets |

To publish on a static web host, upload the contents of `dist/` and use `index.html` as the entry point. The project uses native browser modules and has no package installation or build step.

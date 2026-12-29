# Quiz Board

Make a quiz board with text, images and sound, then play it with teams on a big screen. In English and Swedish.

**Website:** https://savecod3s.github.io/quiz-board/

The guide for people who make and host games is in [GUIDE.md](GUIDE.md).

## How it works

The website is only static files. Games are stored in the browser (IndexedDB) and can be exported to a `.quiz` file, which is a zip with `game.json` and the media. Nothing is uploaded, so questions never end up in this repository.

## Development

Needs Node.js 22 or newer.

```sh
npm install
npm run dev      # local website with live reload
npm test         # scoring, storage and game file tests
npm run build    # type check and build to dist/
```

| Folder | Contents |
|---|---|
| `src/model` | Data types, scoring rules, sample game |
| `src/storage` | Browser database, game file, image and sound checks |
| `src/pages`, `src/components` | Start page, editor and game |
| `src/audio` | Generated sound effects |
| `src/i18n` | English and Swedish text |

## Hosting

Every push to `main` is tested and published to GitHub Pages by `.github/workflows/deploy.yml`.

Games belong to the web address where they were made. **Export all games before moving the website to a new address**, then import them there.

### Give the site to someone with GitHub

- Collaborator: Settings, Collaborators, Add people. The address stays the same.
- New owner: Settings, General, Transfer ownership. The address changes to theirs, and they need to turn on Pages under Settings, Pages, Source: GitHub Actions.

### Host it without GitHub

Run `npm run build` and send the `dist` folder. The new owner needs a free account with one of these and uploads the folder in the browser:

- **Netlify:** add a new site by manual deploy and drop the folder on the page.
- **Cloudflare Pages:** create a Pages project with direct upload and drop the folder on the page.

The build uses relative paths, so the same folder works on any static host. Opening `index.html` directly from the disk does not work.

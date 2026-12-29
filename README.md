# mustafaa.xyz

The portfolio of Mustafa Al-Mosuli, senior backend and AI engineer in Baghdad. It is told as a walk through Iraqi history: eight 3D scenes, from the Ishtar Gate to the Tigris at night, with the work written over them. English is at `/`, Arabic at `/ar`.

## How it is built

- **Next.js 15 (App Router), React 19, TypeScript.** Every page is static, one ready-made file for each language.
- **three.js** draws the scenes. The words are ordinary HTML, so they can be read, searched and printed without it. With reduced motion, without WebGL, or without JavaScript, the page is an illustrated article.
- **Plain CSS** in `src/styles`, with logical properties, so one set of rules serves both reading directions.
- **The music** is made in the browser with Web Audio. There are no sound files.
- **The contact form** sends through [EmailJS](https://www.emailjs.com). Without its keys the page shows the email address instead.
- No cookies and no analytics.

## Run it

Needs Node 20.9 or later.

```bash
npm install
npm run dev      # http://localhost:3111
```

For the contact form, put these in `.env.local`. They end up in the page, so they are identifiers, not secrets. Changing them needs a new build.

```bash
NEXT_PUBLIC_EMAILJS_SERVICE_ID=your_service_id
NEXT_PUBLIC_EMAILJS_TEMPLATE_ID=your_template_id
NEXT_PUBLIC_EMAILJS_PUBLIC_KEY=your_public_key
```

The EmailJS template receives `from_name`, `reply_to` and `message`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3111 |
| `npm run build`, `npm start` | Production build, then serve it on port 3111 |
| `npm run lint` | ESLint |
| `npm test` | Quick tests: copy in both languages, metadata, mail, résumé files, movement |
| `npm run test:site` | Browser tests of a running production build. No message is sent |
| `npm run cv` | Prints `/cv` and `/ar/cv` to the two résumé PDFs. Run it after changing the copy |
| `npm run stills` | Photographs the scenes for the pictures shown without 3D, and the share image |
| `npm run art` | Draws the relief artwork into `public/art` |

`cv`, `stills` and `test:site` need the site running, and use Google Chrome. `SITE_URL` points them at another address, `CV_BROWSER` at another browser. The résumé tests read the PDFs with `pdftotext` (Poppler), Ghostscript and `pypdfium2`, and skip the ones that are not installed. The words that only the résumé uses, and its order, are in `src/lib/cv`.

The people and the horse are built in Blender: see `scripts/blender/build.sh` and `scripts/blender/horse.sh`.

## Where things are

```
src/app            Pages. (en) and (ar) each have their own root layout; global-not-found answers wrong addresses
src/components
  layout           Page frame, menu, footer, front doors
  sections         The words over each scene, the form, the résumé, the privacy page
  three            The 3D: stage, tour, people, places
  ui               Small shared parts
src/lib
  i18n             Every sentence, in en/ and ar/. A missing translation is a type error
  content.ts       Facts that are the same in both languages: addresses, dates, files
  mail.ts          The mail service
src/styles         Tokens, type, scenes, controls, print
public             Pictures, models, résumé files
scripts            What makes the files in public
tests              Quick tests; tests/site needs a running build
```

To change a sentence, edit it in both `src/lib/i18n/en` and `src/lib/i18n/ar`, then run `npm test` and `npm run cv`. The 3D counts the passages of a scene, so adding or removing one also needs a change in `src/components/three/places`.

## Credits

Models, fonts and their licences are in [CREDITS.md](CREDITS.md).

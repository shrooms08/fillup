# Fillup

Fillup: say it, it's filled. Fillup helps people in India fill in an English form just by talking in their own language. The app asks each question aloud in Hindi, the person answers by voice, and the English answer appears in the right box while they watch. They check every answer by hearing it read back, then download the filled PDF and submit it themselves. Built for the Sarvam Year-End Hackathon (Open Initiative track).

## The idea

Many people can say their answers but cannot write them in English. Fillup asks one question at a time, in the person's language. It sends the spoken answer to Sarvam to get the English text, puts it in the highlighted box, and reads every answer back in the same language. Nothing is final until the person confirms it. Answers live only in the browser tab and are gone when it closes. There are no accounts and no database.

## Screens

1. **Start**: pick a language (Hindi is ready; Tamil and Bengali show "Coming soon") and a form. Use the built-in sample job application, or upload your own PDF (only fillable PDFs; a PDF with no fillable boxes gets a plain error).
2. **Fill**: the form on one side, one large microphone button on the other. The app asks one question aloud, shows what it heard and the English answer, and the person can say or tap "repeat", "skip" or "change it".
3. **Check**: every answer is read back in the person's language and must be confirmed. Signature and declaration are never asked or filled; the form says so.
4. **Download**: the filled PDF downloads. The person submits it themselves. The app never submits or signs anything.

## Sarvam AI products used

All Sarvam calls run on the server only (in `app/api/`). The key never reaches the browser.

- **saaras:v4** (speech to text): translates the spoken answer to English, and transcribes the original Hindi for the "what I heard" line. Recordings up to 30 seconds.
- **bulbul:v4-flash** (text to speech): asks each question aloud in Hindi and plays back the read-back.
- **sarvam-105b** (chat): turns a spoken answer into the right format for its box (names, dates, phone numbers, ID numbers).

The model names are set in `lib/sarvam-config.ts`. They were checked against the installed `sarvamai` SDK types, not yet against the live Sarvam docs.

## Demo data and not yet built

- **Demo data without a key**: with no `SARVAM_API_KEY`, the app runs in demo mode. Speech to text returns made-up Hindi and English answers, chat uses simple local rules, and text to speech plays a plain tone. The app labels these as "Demo data". The sample people are made up.
- **Tamil and Bengali**: shown in the language picker as "Coming soon". Not wired up.
- **Own PDF upload**: only the one tested sample form is accepted. General PDF field mapping is not built.
- **Not built**: accounts, database, non-fillable PDF handling beyond an error message, signing or submitting forms, voice commands beyond repeat, skip and change it.

## Setup (from a clean checkout)

You need Node.js 20 or newer and npm.

```bash
git clone <your-repo-url> fillup
cd fillup
npm install
cp .env.example .env
```

Open `.env` in a text editor and paste your Sarvam subscription key after `SARVAM_API_KEY=`. Keep `.env` private: it is listed in `.gitignore` and must never be committed. If you leave the value empty, the app runs in demo mode.

Start the app:

```bash
npm run dev
```

Then open http://localhost:3000 in a browser. On a phone on the same network, use the computer's address on port 3000 (microphone access needs HTTPS on most phones, so use a deployed link for a real phone test).

Other commands:

- `npm test`: runs the test suite.
- `npm run typecheck`: checks the TypeScript types.
- `npm run build` then `npm start`: runs the production build.
- `npm run make-sample-pdf`: regenerates the sample PDF in `public/forms/`.

## Project layout

- `app/`: pages (Start, Fill, Check) and API routes (`api/stt`, `api/tts`, `api/chat`, `api/pdf`).
- `lib/`: Sarvam server client, format rules, recorder, error messages, PDF helpers.
- `public/forms/sample-job-application.pdf`: the one tested fillable sample form.
- `theme/`: the design tokens and base styles.
- `tests/`: node tests.

## Security

- No secrets in the repository. `.env` and `.env.*` are ignored by git; only `.env.example` (with an empty key) is committed.
- The Sarvam key is read on the server from `SARVAM_API_KEY` and is never sent to the browser.
- Uploaded PDFs are checked in the browser and never uploaded.

<!-- Grayham: the part below is written by Grayham -->

## Run it on your computer

The same steps work on a Mac and on Windows.

1. Install Node.js, the version marked LTS, from https://nodejs.org/ (once per computer).
2. Unzip the project, or download it from your repository on GitHub (the green **Code** button, then **Download ZIP**).
3. Open a window for commands in the project's folder. On a Mac: open **Terminal**, type `cd ` (with a space), drag the folder onto the window and press Return. On Windows: open the folder in File Explorer, click the address bar, type `powershell` and press Enter.
4. Make your own settings file from the example, still in the same window. On a Mac: `cp .env.example .env.local`. On Windows: `Copy-Item .env.example .env.local`.
5. Open `.env.local` in a text editor and paste each key after its `=` (see **Keys it needs** below). Never share or upload this file: it stays on your computer.
6. Install what the project uses: `npm install` (it takes a minute or two the first time).
7. Start it: `npm run dev`. Then open http://localhost:3000 in your browser. To stop it, press Control and C in that window.

### Keys it needs

The app runs without them, with demo data marked as such. Each one makes a part of it real.

- `SARVAM_API_KEY`: Run one live Sarvam speech-to-text test with your key. Grayham doesn't know where to get this one. The hackathon's page may say: https://www.sarvam.ai/year-end-hackathon

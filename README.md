> **Unfinished.** 4 of 8 tasks are done. The build stopped at: task 5, "Build Start screen with language and form pickers". Some parts may not work yet.

# Fillup say

Made with Grayham.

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

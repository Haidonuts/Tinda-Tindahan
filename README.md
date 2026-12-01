# Tinda-Tindahan!

A browser-based Filipino sari-sari store cashier game for practicing arithmetic and making change. Play scored sessions in Relaxed or Difficult Mode, or practice at your own pace. Scored progress is saved in your browser.

## Run locally

From the project root, serve the files over HTTP:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/` in your browser.

## Run tests

Use Node.js 22 or later:

```sh
node --test tests/*.test.mjs
```

The game uses HTML, CSS, and vanilla JavaScript. There is no build step.

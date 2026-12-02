# Tinda-Tindahan!

Tinda-Tindahan! is a browser-based educational game set in a Filipino sari-sari store. Players practice addition, multiplication, and subtraction by totaling orders, calculating change, and choosing Philippine bills and coins.

## How it plays

Serve ten customers in each session. Correct answers earn points in scored modes, and each completed transaction earns a customer star. The final score determines the story ending.

- **Relaxed** gives players more time to complete each transaction.
- **Difficult** uses harder arithmetic and shorter customer patience.
- **Practice** lets players work at their own pace without scoring or saving a session.

The game includes an illustrated tutorial, keyboard calculator controls, separate music and sound settings, and progress tracking for scored sessions. Profiles, settings, and scored history are saved in the current browser.

## Run locally

The game uses HTML, CSS, and vanilla JavaScript. From the project root, start a local HTTP server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local game](http://127.0.0.1:8000/) in a browser.

## Project structure

- `index.html` contains the game screens.
- `css/` contains the visual styles and layouts.
- `js/presentation/` handles rendering, interaction, and media playback.
- `js/logic/` contains gameplay, navigation, and progress calculations.
- `js/data/` contains the catalog, asset references, and browser storage.
- `assets/` contains the illustrations, audio, video, and font.

## Third-party fonts

- **Lilita One Regular v1.002** © 2011 Juan Montoreano. The bundled font identifies “Lilita One” as its reserved font name. [SIL Open Font License 1.1](assets/fonts/LilitaOne-OFL.txt)
- **Public Sans v1.003** is based on Libre Franklin by Impallari Type, with modifications by Dan O. Williams and the U.S. Web Design System. The [release OFL notice](assets/fonts/PublicSans-OFL.txt) and [USWDS attribution and license terms](assets/fonts/PublicSans-LICENSE.md) cover the Public Sans WOFF2 and OTF files.

These notices apply to the font files.

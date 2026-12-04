<div align="center">

# Tinda-Tindahan!

<img src="assets/backgrounds/tinda_tindahan.png" alt="Tinda-Tindahan! game banner" width="850" />
<br>

### 🎮 [Play Tinda-Tindahan!](https://haidonuts.github.io/Tinda-Tindahan/)

*Add it up, count the change, and keep your customers happy!*

</div>

---

## About the Game

**Tinda-Tindahan!** is an interactive educational web game designed for elementary school learners. Set in a familiar Filipino sari-sari store, it introduces practical arithmetic through everyday buying and selling using Philippine peso denominations.

Nanay needs to leave for a while, and her child is tasked with looking after the store. As the little shopkeeper, the player serves customers, calculates purchases, determines change, and hands back the correct bills and coins. The game encourages mathematical reasoning, accuracy, and confidence through a playful, culturally familiar experience.

## How to Play

1. **Calculate the total purchase.** Add the prices of different products or multiply a unit price by the quantity ordered.
2. **Calculate the change.** Subtract the purchase total from the customer's payment.
3. **Give the correct change.** Select Philippine bills and coins that add up to the required amount.
4. **Serve ten customers.** Earn points and stars in scored modes, and see how the story ends!

## Game Modes

| Mode | Description |
| :--- | :--- |
| 🟢 **Relaxed** | A gentler challenge with more time and simpler transactions. |
| 🟠 **Difficult** | More challenging orders and shorter customer patience. |
| 🔵 **Practice** | Untimed arithmetic practice without scored session records. |

## Features

- Randomized customer orders with addition, multiplication, and subtraction.
- Interactive cash register with Philippine peso bills and coins.
- Calculator input through mouse, touchscreen, and physical keyboard.
- Customer patience timers and helpful reminders for incorrect answers.
- Points and customer stars, with a maximum score of 500 per scored session.
- Animated introductory story with Nanay, a Skip button, and configurable intro playback.
- **Playtime Unlocked!** and **Siesta Time!** story endings based on the player's score.
- My Progress dashboard with session history, accuracy, and learning trends.
- Local player profile with editable username, age, and grade level.
- Independent background music and sound effect controls.
- Web app shortcut support on compatible browsers.

## System Architecture

The game follows a **three-layer architecture**. All layers run within the browser; no separate application server or remote database is required.

| Layer | Responsibility |
| :--- | :--- |
| 🎨 **Presentation** | Screens, navigation, animations, calculator, and player interactions. |
| ⚙️ **Business Logic** | Order generation, arithmetic validation, scoring, timers, and game rules. |
| 🗂️ **Data** | Product catalog, player profiles, settings, and completed scored sessions. |

## Technologies Used

- **HTML5** — page structure and game interface
- **CSS3** — visual design, layout, and animations
- **JavaScript** — gameplay mechanics, state management, and interactions
- **Web Storage API (localStorage)** — local profile, preferences, and progress persistence
- **Web Audio / HTML media** — music and sound effects
- **Web App Manifest** — app identity and shortcut support
- **Git & GitHub** — version control and collaboration
- **GitHub Pages** — web hosting

## Run Locally

Clone the repository and start a static HTTP server from the project root:

```bash
git clone https://github.com/Haidonuts/Tinda-Tindahan.git
cd Tinda-Tindahan
python3 -m http.server 8000
```

Open `http://localhost:8000/` in your browser. On Windows, use `py -m http.server 8000` if Python is available through the Python launcher instead.

You can also play the hosted version using the link at the top of this README. An internet connection is needed to reliably load the hosted game; offline operation is not guaranteed.

## Data & Privacy

Player profiles, preferences, and completed scored sessions are stored locally in the browser. The game does not require an online account or a remote database. Clearing browser storage may remove saved progress, and local records are not designed to be tamper-proof.

## Team

<div align="center">

|     Project Members |
| :--- |
| De Leon, Kate Hannah Ben P. |
| Umali, Rechel R. |
| Fanoga, Haidie N. |

**Bachelor of Science in Computer Science**  
College of Informatics and Computing Sciences  
Batangas State University – The National Engineering University  
Alangilan Campus

</div>

## Acknowledgments

The game draws inspiration from Filipino sari-sari stores and everyday community transactions. Typography uses **Lilita One** and **Public Sans**, with their respective license notices provided in the project's font assets.

---

<div align="center">

*Made for young learners, one customer at a time.*

</div>

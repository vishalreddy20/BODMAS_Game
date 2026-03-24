# BODMAS Bus Jam

A browser-based math game to practice BODMAS operator order with animated gameplay, levels, hints, and leaderboard support.

## Quick Start (No Install Needed)

1. Download and extract the zip.
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox).
3. Enter your name and click **Start Game**.

That is enough to play immediately.

## Leaderboard Modes

### 1) Local mode (works instantly)
- Scores are saved in browser local storage.
- Open `leaderboard.html` to view local scores.
- This mode works even without PHP/MySQL.

### 2) Lightweight shared mode (PHP only, no MySQL)
- Run with any PHP server (XAMPP Apache, Laragon, or `php -S` if PHP is installed).
- Scores are stored in `scores.json` on the server.
- This gives a shared leaderboard for users hitting the same hosted instance, without database setup.

### 3) Full server mode (optional, PHP + MySQL)
Use this if you want MySQL-backed shared/global scores.

Requirements:
- XAMPP or any PHP server with MySQL
- A database named `bodmas_game`
- A table named `bodmas_scores`

SQL:

```sql
CREATE DATABASE IF NOT EXISTS bodmas_game;
USE bodmas_game;

CREATE TABLE IF NOT EXISTS bodmas_scores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  player_name VARCHAR(20) NOT NULL,
  score INT NOT NULL,
  level_reached INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Run with XAMPP:
1. Copy this folder into `htdocs`.
2. Start Apache and MySQL.
3. Open `http://localhost/BODMAS_Game/index.html`.
4. In game over modal, click **Submit to Leaderboard**.
5. Open `http://localhost/BODMAS_Game/leaderboard.php` for server leaderboard.

If MySQL is unavailable, the app now automatically falls back to `scores.json` storage.

## Files

- `index.html` - Main game UI
- `game.js` - Game logic
- `style.css` - Main styles
- `leaderboard.html` - Local leaderboard page
- `save_score.php` - API endpoint to store score in MySQL
- `leaderboard.php` - MySQL leaderboard page
- `scores.json` - Legacy/local data file (optional)

## Notes

- The game is fully playable offline as a static website.
- If PHP is unavailable, score submission gracefully falls back to local save.

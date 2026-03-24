<?php
declare(strict_types=1);

$scores = [];

$dbError = '';
$dataSource = 'mysql';

function read_scores_from_json(): array {
  $jsonPath = __DIR__ . DIRECTORY_SEPARATOR . 'scores.json';
  if (!is_file($jsonPath)) {
    return [];
  }

  $raw = @file_get_contents($jsonPath);
  if (!is_string($raw) || trim($raw) === '') {
    return [];
  }

  $decoded = json_decode($raw, true);
  if (!is_array($decoded)) {
    return [];
  }

  $mapped = [];
  foreach ($decoded as $row) {
    if (!is_array($row)) {
      continue;
    }
    $mapped[] = [
      'player_name' => (string)($row['name'] ?? 'Player'),
      'score' => (int)($row['score'] ?? 0),
      'level_reached' => (int)($row['level'] ?? 1),
      'created_at' => (string)($row['created_at'] ?? '-')
    ];
  }

  usort($mapped, static function ($a, $b) {
    $scoreCmp = ((int)$b['score']) <=> ((int)$a['score']);
    if ($scoreCmp !== 0) {
      return $scoreCmp;
    }
    return strcmp((string)$b['created_at'], (string)$a['created_at']);
  });

  return array_slice($mapped, 0, 10);
}

if (!extension_loaded('mysqli')) {
  $scores = read_scores_from_json();
  $dataSource = 'json';
  if (count($scores) === 0) {
    $dbError = 'MySQLi extension is not enabled and no file leaderboard data was found.';
  }
} else {
  $dbHost = '127.0.0.1';
  $dbUser = 'root';
  $dbPass = '';
  $dbName = 'bodmas_game';
  $dbPort = 3306;

  $mysqli = @new mysqli($dbHost, $dbUser, $dbPass, $dbName, $dbPort);
  if ($mysqli->connect_error) {
    $scores = read_scores_from_json();
    $dataSource = 'json';
    if (count($scores) === 0) {
      $dbError = 'Database connection failed and no file leaderboard data was found.';
    }
  } else {
    $mysqli->set_charset('utf8mb4');
    $result = $mysqli->query('SELECT player_name, score, level_reached, created_at FROM bodmas_scores ORDER BY score DESC, created_at DESC LIMIT 10');
    if ($result) {
      while ($row = $result->fetch_assoc()) {
        $scores[] = $row;
      }
      $result->free();
    } else {
      $scores = read_scores_from_json();
      $dataSource = 'json';
      if (count($scores) === 0) {
        $dbError = 'Failed to read leaderboard data from database or file.';
      }
    }
    $mysqli->close();
  }
}

$topTen = $scores;

function esc(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>BODMAS Bus Jam Leaderboard</title>
  <style>
    body {
      margin: 0;
      font-family: "Trebuchet MS", "Comic Sans MS", sans-serif;
      background: linear-gradient(150deg, #fff1b8, #a5f3fc);
      color: #1f2937;
      min-height: 100vh;
      display: grid;
      place-items: center;
    }
    .panel {
      width: min(760px, 94vw);
      background: #ffffffef;
      border-radius: 16px;
      border: 3px solid #fff;
      box-shadow: 0 10px 24px #0000001a;
      padding: 1rem;
    }
    h1 {
      margin: 0 0 0.4rem;
      color: #0f172a;
    }
    p {
      margin-top: 0;
      color: #334155;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      overflow: hidden;
      border-radius: 12px;
      background: #f8fafc;
    }
    th,
    td {
      padding: 0.6rem;
      text-align: left;
      border-bottom: 1px solid #dbeafe;
      font-weight: 700;
    }
    th {
      background: #3a86ff;
      color: #fff;
    }
    tr:nth-child(even) td {
      background: #eef6ff;
    }
    .actions {
      display: flex;
      gap: 0.6rem;
      margin-top: 0.9rem;
    }
    a {
      text-decoration: none;
      background: #ff6b6b;
      color: #fff;
      padding: 0.55rem 0.9rem;
      border-radius: 10px;
      font-weight: 700;
    }
  </style>
</head>
<body>
  <main class="panel">
    <h1>Top 10 BODMAS Drivers</h1>
    <p>Best scores from the Bus Jam math routes.
      <?php if ($dataSource === 'json'): ?>
        <br><strong>Source:</strong> File leaderboard (scores.json)
      <?php else: ?>
        <br><strong>Source:</strong> MySQL leaderboard
      <?php endif; ?>
    </p>

    <table>
      <thead>
        <tr>
          <th>Rank</th>
          <th>Player</th>
          <th>Score</th>
          <th>Level</th>
          <th>Date</th>
        </tr>
      </thead>
      <tbody>
      <?php if ($dbError !== ''): ?>
        <tr>
          <td colspan="5"><?php echo esc($dbError); ?> Make sure bodmas_game.bodmas_scores exists.</td>
        </tr>
      <?php elseif (count($topTen) === 0): ?>
        <tr>
          <td colspan="5">No scores yet. Play the game and submit a score.</td>
        </tr>
      <?php else: ?>
        <?php foreach ($topTen as $index => $entry): ?>
          <tr>
            <td><?php echo (int)$index + 1; ?></td>
            <td><?php echo esc((string)($entry['player_name'] ?? 'Player')); ?></td>
            <td><?php echo (int)($entry['score'] ?? 0); ?></td>
            <td><?php echo (int)($entry['level_reached'] ?? 1); ?></td>
            <td><?php echo esc((string)($entry['created_at'] ?? '-')); ?></td>
          </tr>
        <?php endforeach; ?>
      <?php endif; ?>
      </tbody>
    </table>

    <div class="actions">
      <a href="index.html">Back to Game</a>
    </div>
  </main>
</body>
</html>

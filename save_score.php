<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Only POST is allowed']);
    exit;
}

$rawInput = file_get_contents('php://input');
$payload = [];

if ($rawInput !== false && trim($rawInput) !== '') {
    $decoded = json_decode($rawInput, true);
    if (is_array($decoded)) {
        $payload = $decoded;
    }
}

if (empty($payload)) {
    $payload = $_POST;
}

$name = isset($payload['name']) ? trim((string)$payload['name']) : '';
$score = isset($payload['score']) ? (int)$payload['score'] : -1;
$level = isset($payload['level']) ? (int)$payload['level'] : -1;

if (!preg_match('/^[a-zA-Z0-9 ]{1,20}$/', $name)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid player name']);
    exit;
}

if ($score < 0 || $score > 999999) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Score out of range']);
    exit;
}

if ($level < 1 || $level > 99) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Level out of range']);
    exit;
}

$entry = [
    'name' => $name,
    'score' => $score,
    'level' => $level,
    'created_at' => date('Y-m-d H:i:s')
];

function save_score_to_json(array $entry): bool {
    $jsonPath = __DIR__ . DIRECTORY_SEPARATOR . 'scores.json';
    $dir = dirname($jsonPath);
    if (!is_dir($dir) && !@mkdir($dir, 0777, true)) {
        return false;
    }

    $fp = @fopen($jsonPath, 'c+');
    if ($fp === false) {
        return false;
    }

    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        return false;
    }

    $existing = stream_get_contents($fp);
    $scores = [];
    if (is_string($existing) && trim($existing) !== '') {
        $decoded = json_decode($existing, true);
        if (is_array($decoded)) {
            $scores = $decoded;
        }
    }

    $scores[] = $entry;
    usort($scores, static function ($a, $b) {
        $scoreA = (int)($a['score'] ?? 0);
        $scoreB = (int)($b['score'] ?? 0);
        if ($scoreA !== $scoreB) {
            return $scoreB <=> $scoreA;
        }
        $dateA = (string)($a['created_at'] ?? '');
        $dateB = (string)($b['created_at'] ?? '');
        return strcmp($dateB, $dateA);
    });
    $scores = array_slice($scores, 0, 200);

    ftruncate($fp, 0);
    rewind($fp);
    $ok = fwrite($fp, json_encode($scores, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)) !== false;
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    return $ok;
}

if (!extension_loaded('mysqli')) {
    if (save_score_to_json($entry)) {
        echo json_encode([
            'success' => true,
            'message' => 'Score saved to file leaderboard (MySQL not enabled)',
            'entry' => $entry,
            'storage' => 'json'
        ]);
        exit;
    }

    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'MySQL is not enabled and file fallback failed']);
    exit;
}

$dbHost = '127.0.0.1';
$dbUser = 'root';
$dbPass = '';
$dbName = 'bodmas_game';
$dbPort = 3306;

$mysqli = @new mysqli($dbHost, $dbUser, $dbPass, $dbName, $dbPort);
if ($mysqli->connect_error) {
    if (save_score_to_json($entry)) {
        echo json_encode([
            'success' => true,
            'message' => 'Score saved to file leaderboard (database unavailable)',
            'entry' => $entry,
            'storage' => 'json'
        ]);
        exit;
    }

    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database connection failed and file fallback failed']);
    exit;
}

$mysqli->set_charset('utf8mb4');

$stmt = $mysqli->prepare('INSERT INTO bodmas_scores (player_name, score, level_reached) VALUES (?, ?, ?)');
if (!$stmt) {
    $mysqli->close();
    if (save_score_to_json($entry)) {
        echo json_encode([
            'success' => true,
            'message' => 'Score saved to file leaderboard (database statement unavailable)',
            'entry' => $entry,
            'storage' => 'json'
        ]);
        exit;
    }

    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Failed to prepare insert statement']);
    exit;
}

$stmt->bind_param('sii', $name, $score, $level);
$ok = $stmt->execute();
$stmt->close();
$mysqli->close();

if (!$ok) {
    if (save_score_to_json($entry)) {
        echo json_encode([
            'success' => true,
            'message' => 'Score saved to file leaderboard (database write failed)',
            'entry' => $entry,
            'storage' => 'json'
        ]);
        exit;
    }

    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Failed to save score']);
    exit;
}

echo json_encode([
    'success' => true,
    'message' => 'Score saved to MySQL',
    'entry' => $entry,
    'storage' => 'mysql'
]);

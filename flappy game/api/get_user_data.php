<?php
include __DIR__ . '/../../config.php';

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in.']);
    exit;
}

$user_id = $_SESSION['user_id'];

// Get user's game data
$stmt = $pdo->prepare("SELECT username, coins, shield_count, owned_skins, custom_skins, custom_music, current_skin, current_music FROM users WHERE id = ?");
$stmt->execute([$user_id]);
$user_data = $stmt->fetch();

if (!$user_data) {
    echo json_encode(['success' => false, 'message' => 'User not found.']);
    exit;
}

// Get user's personal high score
$stmt = $pdo->prepare("SELECT MAX(score) AS high_score FROM scores WHERE user_id = ?");
$stmt->execute([$user_id]);
$score_data = $stmt->fetch();

$user_data['high_score'] = $score_data['high_score'] ?? 0;

// Decode the JSON fields
$user_data['owned_skins'] = json_decode($user_data['owned_skins']);
$user_data['custom_skins'] = json_decode($user_data['custom_skins']);
$user_data['custom_music'] = json_decode($user_data['custom_music']);

echo json_encode(['success' => true, 'data' => $user_data]);
?>
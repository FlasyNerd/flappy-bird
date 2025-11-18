<?php
include __DIR__ . '/../../config.php';
if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in.']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

$coins = $data['coins'] ?? 0;
$shield_count = $data['shieldCount'] ?? 0;
$owned_skins = $data['ownedSkins'] ?? ['classic'];
$current_skin = $data['currentSkin'] ?? 'classic';
$current_music = $data['currentMusic'] ?? null;
$user_id = $_SESSION['user_id'];

// Encode skins array back to JSON for database storage
$owned_skins_json = json_encode($owned_skins);

$stmt = $pdo->prepare(
    "UPDATE users SET 
        coins = ?, 
        shield_count = ?, 
        owned_skins = ?, 
        current_skin = ?, 
        current_music = ? 
    WHERE id = ?"
);

if ($stmt->execute([$coins, $shield_count, $owned_skins_json, $current_skin, $current_music, $user_id])) {
    echo json_encode(['success' => true, 'message' => 'Game data saved.']);
} else {
    echo json_encode(['success' => false, 'message' => 'Failed to save data.']);
}
?>
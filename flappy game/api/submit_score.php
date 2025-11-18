<?php
include __DIR__ . '/../../config.php';

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in.']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);
$score = $data['score'] ?? 0;
$user_id = $_SESSION['user_id'];

$stmt = $pdo->prepare("INSERT INTO scores (user_id, score) VALUES (?, ?)");

if ($stmt->execute([$user_id, $score])) {
    echo json_encode(['success' => true, 'message' => 'Score submitted!']);
} else {
    echo json_encode(['success' => false, 'message' => 'Failed to submit score.']);
}
?>
<?php
include __DIR__ . '/../../config.php';

// This file is public, no login check needed

$stmt = $pdo->query("
    SELECT u.username, MAX(s.score) AS high_score
    FROM scores s
    JOIN users u ON s.user_id = u.id
    GROUP BY u.id, u.username
    ORDER BY high_score DESC
    LIMIT 10
");

$leaderboard = $stmt->fetchAll();

echo json_encode(['success' => true, 'data' => $leaderboard]);
?>
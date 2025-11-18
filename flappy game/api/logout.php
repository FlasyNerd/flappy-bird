<?php
include __DIR__ . '/../../config.php';

// Unset all session variables
$_SESSION = [];

// Destroy the session
session_destroy();

echo json_encode(['success' => true, 'message' => 'Logged out successfully.']);
?>
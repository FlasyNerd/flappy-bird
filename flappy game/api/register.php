<?php
include __DIR__ . '/../../config.php';

$data = json_decode(file_get_contents('php://input'), true);

$username = $data['username'] ?? '';
$email = $data['email'] ?? '';
$password = $data['password'] ?? '';
$otp = $data['otp'] ?? '';
$guestData = $data['guestData'] ?? null;

// Validation
if (empty($username) || empty($email) || empty($password) || empty($otp)) {
    echo json_encode(['success' => false, 'message' => 'All fields are required.']);
    exit;
}

// Check OTP
if (!isset($_SESSION['otp']) || !isset($_SESSION['otp_email'])) {
    echo json_encode(['success' => false, 'message' => 'Please send an OTP first.']);
    exit;
}

if ($otp != $_SESSION['otp'] || $email != $_SESSION['otp_email']) {
    echo json_encode(['success' => false, 'message' => 'Invalid OTP or email.']);
    exit;
}

// Check OTP expiry (10 minutes)
if (time() - $_SESSION['otp_time'] > 600) {
    echo json_encode(['success' => false, 'message' => 'OTP has expired. Please request a new one.']);
    exit;
}

// Check if username/email already exists (redundant check, but good)
$stmt = $pdo->prepare("SELECT id FROM users WHERE username = ? OR email = ?");
$stmt->execute([$username, $email]);
if ($stmt->fetch()) {
    echo json_encode(['success' => false, 'message' => 'Username or email already taken.']);
    exit;
}

// Hash password
$password_hash = password_hash($password, PASSWORD_DEFAULT);

// Process guest data if it exists
$initial_coins = $guestData['coins'] ?? 0;
$initial_shields = $guestData['shieldCount'] ?? 0;
$initial_skins = json_encode($guestData['ownedSkins'] ?? ['classic']);

// Insert new user
$stmt = $pdo->prepare("INSERT INTO users (username, email, password_hash, coins, shield_count, owned_skins) VALUES (?, ?, ?, ?, ?, ?)");

if ($stmt->execute([$username, $email, $password_hash, $initial_coins, $initial_shields, $initial_skins])) {
    // Clear OTP from session
    unset($_SESSION['otp']);
    unset($_SESSION['otp_email']);
    unset($_SESSION['otp_time']);
    
    // Automatically log them in
    $_SESSION['user_id'] = $pdo->lastInsertId();
    $_SESSION['username'] = $username;
    echo json_encode(['success' => true, 'message' => 'Registration successful! Your guest data has been saved.']);
} else {
    echo json_encode(['success' => false, 'message' => 'Registration failed.']);
}
?>
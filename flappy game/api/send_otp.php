<?php
// This file is in the /api/ folder, so config.php is one level up.
include __DIR__ . '/../../config.php';

$data = json_decode(file_get_contents('php://input'), true);
$email = $data['email'] ?? '';

if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo json_encode(['success' => false, 'message' => 'Invalid email address.']);
    exit;
}

// Check if email is already in use
$stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
$stmt->execute([$email]);
if ($stmt->fetch()) {
    echo json_encode(['success' => false, 'message' => 'This email is already registered.']);
    exit;
}

// Generate OTP
$otp = rand(100000, 999999);

// Store OTP in session
$_SESSION['otp'] = $otp;
$_SESSION['otp_email'] = $email;
$_SESSION['otp_time'] = time(); // For expiry

// Send email
$subject = 'Your Flappy Bird Verification Code';
$body = "Your verification code is: <h2>$otp</h2><p>This code is valid for 10 minutes.</p>";

if (sendEmail($email, $subject, $body)) {
    echo json_encode(['success' => true, 'message' => 'OTP sent to your email.']);
} else {
    echo json_encode(['success' => false, 'message' => 'Failed to send OTP. Please try again.']);
}
?>
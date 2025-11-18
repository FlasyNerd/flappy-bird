<?php
include __DIR__ . '/../../config.php';

$data = json_decode(file_get_contents('php://input'), true);
$email = $data['email'] ?? '';

if (empty($email)) {
    echo json_encode(['success' => false, 'message' => 'Please enter your email.']);
    exit;
}

// Check if email *exists*
$stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
$stmt->execute([$email]);
if (!$stmt->fetch()) {
    echo json_encode(['success' => false, 'message' => 'No account found with this email.']);
    exit;
}

// Generate OTP
$otp = rand(100000, 999999);

// Store OTP in session
$_SESSION['reset_otp'] = $otp;
$_SESSION['reset_email'] = $email;
$_SESSION['reset_time'] = time();

// Send email
$subject = 'Your Flappy Bird Password Reset Code';
$body = "Your password reset code is: <h2>$otp</h2><p>This code is valid for 10 minutes.</p>";

if (sendEmail($email, $subject, $body)) {
    echo json_encode(['success' => true, 'message' => 'Reset OTP sent to your email.']);
} else {
    echo json_encode(['success' => false, 'message' => 'Failed to send OTP.']);
}
?>
<?php
include __DIR__ . '/../../config.php';

$data = json_decode(file_get_contents('php://input'), true);
$email = $data['email'] ?? '';
$otp = $data['otp'] ?? '';
$newPassword = $data['password'] ?? '';

if (empty($email) || empty($otp) || empty($newPassword)) {
    echo json_encode(['success' => false, 'message' => 'All fields are required.']);
    exit;
}

// Check OTP
if (!isset($_SESSION['reset_otp']) || $otp != $_SESSION['reset_otp'] || $email != $_SESSION['reset_email']) {
    echo json_encode(['success' => false, 'message' => 'Invalid or expired OTP.']);
    exit;
}

// Check expiry (10 minutes)
if (time() - $_SESSION['reset_time'] > 600) {
    echo json_encode(['success' => false, 'message' => 'OTP has expired.']);
    exit;
}

// Hash new password
$password_hash = password_hash($newPassword, PASSWORD_DEFAULT);

// Update password in database
$stmt = $pdo->prepare("UPDATE users SET password_hash = ? WHERE email = ?");
if ($stmt->execute([$password_hash, $email])) {
    // Clear session
    unset($_SESSION['reset_otp']);
    unset($_SESSION['reset_email']);
    unset($_SESSION['reset_time']);
    
    echo json_encode(['success' => true, 'message' => 'Password reset successful! You can now login.']);
} else {
    echo json_encode(['success' => false, 'message' => 'Failed to update password.']);
}
?>
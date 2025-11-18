<?php
include __DIR__ . '/../../config.php';

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in.']);
    exit;
}

if (!isset($_FILES['file'])) {
    echo json_encode(['success' => false, 'message' => 'No file uploaded.']);
    exit;
}

$user_id = $_SESSION['user_id'];
$upload_type = $_POST['type'] ?? ''; // 'skin' or 'music'
$file = $_FILES['file'];

// File properties
$file_name = $file['name'];
$file_tmp = $file['tmp_name'];
$file_ext = strtolower(pathinfo($file_name, PATHINFO_EXTENSION));

// Create a unique filename to prevent overwrites
$new_file_name = $user_id . '_' . uniqid('', true) . '.' . $file_ext;

$allowed_skins = ['png'];
$allowed_music = ['mp3'];
$db_column = '';
$upload_path_relative = '';
$max_files = 5; // Set a limit for number of files

if ($upload_type == 'skin' && in_array($file_ext, $allowed_skins)) {
    $upload_path_relative = 'uploads/skins/' . $new_file_name;
    $db_column = 'custom_skins';
} elseif ($upload_type == 'music' && in_array($file_ext, $allowed_music)) {
    $upload_path_relative = 'uploads/music/' . $new_file_name;
    $db_column = 'custom_music';
} else {
    echo json_encode(['success' => false, 'message' => 'Invalid file type. Must be PNG for skins or MP3 for music.']);
    exit;
}

// Full path for moving the file (uses relative path from this file's location)
$upload_path_full = '../' . $upload_path_relative;

// --- New Logic to Update JSON Array ---

try {
    // 1. Get the current list of files
    $stmt = $pdo->prepare("SELECT $db_column FROM users WHERE id = ?");
    $stmt->execute([$user_id]);
    $row = $stmt->fetch();
    
    if (!$row) {
        echo json_encode(['success' => false, 'message' => 'User not found.']);
        exit;
    }

    $files_list = json_decode($row[$db_column], true);
    if (!is_array($files_list)) {
        $files_list = [];
    }

    // 2. Check file limit
    if (count($files_list) >= $max_files) {
        echo json_encode(['success' => false, 'message' => "Upload limit reached. You can only store $max_files custom files."]);
        exit;
    }

    // 3. Move the uploaded file
    if (move_uploaded_file($file_tmp, $upload_path_full)) {
        
        // 4. Add new file to the list
        $new_file_data = [
            'path' => $upload_path_relative,
            'name' => $file_name // Store the original name
        ];
        $files_list[] = $new_file_data;

        // 5. Save the updated list back to the DB
        $stmt = $pdo->prepare("UPDATE users SET $db_column = ? WHERE id = ?");
        $stmt->execute([json_encode($files_list), $user_id]);

        // 6. Return the new file data so the client can add it to the UI
        echo json_encode(['success' => true, 'message' => 'File uploaded!', 'data' => $new_file_data]);

    } else {
        echo json_encode(['success' => false, 'message' => 'Failed to move uploaded file. Check folder permissions.']);
    }

} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'An error occurred: ' . $e->getMessage()]);
}
?>
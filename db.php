<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

$baseDir = dirname(__DIR__);
$dataDir = $baseDir . '/data';

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0775, true);
}

try {
    $db = new PDO('sqlite:' . $dataDir . '/database.sqlite');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    /* SQLITE PERFORMANCE SETTINGS */
    $db->exec("PRAGMA journal_mode = WAL;");
    $db->exec("PRAGMA synchronous = NORMAL;");
    $db->exec("PRAGMA cache_size = 100000;");
    $db->exec("PRAGMA temp_store = MEMORY;");
    $db->exec("PRAGMA foreign_keys = ON;");

    /* USERS TABLE */
    $db->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT,
            password TEXT,
            fullname TEXT,
            role TEXT,
            office TEXT
        )
    ");

    /* CREATE DEFAULT ADMIN */
    $count = $db->query("SELECT COUNT(*) FROM users")->fetchColumn();
    if ($count == 0) {
        $hash = password_hash('admin', PASSWORD_DEFAULT);
        $stmt = $db->prepare("
            INSERT INTO users (username, password, fullname, role, office)
            VALUES (?, ?, ?, ?, ?)
        ");
        $stmt->execute(['admin', $hash, 'System Administrator', 'admin', 'RPMO']);
    }

    /* POTENTIAL LIST TABLE */
    $db->exec("
        CREATE TABLE IF NOT EXISTS potential_list (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT,
            password TEXT,
            fullname TEXT,
            role TEXT DEFAULT 'user',
            office TEXT DEFAULT 'RPMO'
        )
    ");

    /* HOUSEHOLD POTENTIAL */
    $db->exec("
        CREATE TABLE IF NOT EXISTS tbl_potentials (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            HHID TEXT,
            old_region TEXT,
            old_province TEXT,
            old_municipality TEXT,
            old_brgy TEXT,
            new_region TEXT,
            new_province TEXT,
            new_municipality TEXT,
            new_brgy TEXT,
            entry_id TEXT,
            old_fname TEXT,
            old_mname TEXT,
            old_lname TEXT,
            old_ename TEXT,
            new_fname TEXT,
            new_mname TEXT,
            new_lname TEXT,
            new_ename TEXT,
            hh_set TEXT,
            email TEXT,
            contact_number TEXT,
            val_status TEXT,
            recom TEXT,
            dup_ref TEXT,
            remarks TEXT,
            cbdo_stat TEXT,
            cbdo_rem TEXT,
            rpmo_stat TEXT,
            rpmo_rem TEXT,
            modified_by TEXT,
            date_modified,
            mmn TEXT
        )
    ");

    /* MEMBER POTENTIAL */
    $db->exec("
        CREATE TABLE IF NOT EXISTS tbl_member_potential (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hh_id TEXT,
            first_name TEXT,
            middle_name TEXT,
            last_name TEXT,
            ext TEXT,
            birth_date TEXT,
            grade TEXT,
            school TEXT
        )
    ");

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>'DB Error: '.$e->getMessage()]);
    exit;
}
?>
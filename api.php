<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE");
header("Access-Control-Allow-Headers: Content-Type");

require_once 'db_config.php';

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

try {
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database connection failed", "details" => $e->getMessage()]);
    exit;
}

function validateGameData($data, $isUpdate = false) {
    $errors = [];
    
    // Check required fields
    if (empty($data['title'])) {
        $errors[] = "Title is required";
    }
    
    if (empty($data['platform'])) {
        $errors[] = "Platform is required";
    }
    
    if (!isset($data['hours_played']) && !isset($data['hoursPlayed'])) {
        $errors[] = "Hours played is required";
    }
    
    if (empty($data['status'])) {
        $errors[] = "Status is required";
    }
    
    // Validate data types and values
    $hours = $data['hours_played'] ?? $data['hoursPlayed'] ?? null;
    if ($hours !== null && (!is_numeric($hours) || $hours < 0)) {
        $errors[] = "Hours played must be a positive number";
    }
    
    // Validate rating if provided
    if (isset($data['rating']) && ($data['rating'] < 0 || $data['rating'] > 10)) {
        $errors[] = "Rating must be between 0 and 10";
    }
    
    // Validate price if provided
    if (isset($data['price']) && $data['price'] < 0) {
        $errors[] = "Price must be positive";
    }
    
    return $errors;
}

try {
    switch ($method) {
        case 'GET':
            // Debug endpoint to see raw data
            if (isset($_GET['debug']) && $_GET['debug'] === 'raw') {
                $stmt = $pdo->query("SELECT id, title, platform, genre FROM games LIMIT 10");
                $games = $stmt->fetchAll();
                echo json_encode([
                    'debug' => 'raw data from database',
                    'count' => count($games),
                    'games' => $games
                ]);
                break;
            }
            
            // Check if requesting stats
            if (isset($_GET['action']) && $_GET['action'] === 'stats') {
                $stmt = $pdo->query("
                    SELECT 
                        COUNT(*) as total_games,
                        SUM(hours_played) as total_hours,
                        AVG(hours_played) as avg_hours,
                        AVG(rating) as avg_rating,
                        SUM(price) as total_value
                    FROM games
                ");
                $stats = $stmt->fetch();
                echo json_encode($stats);
                break;
            }
            
            // Get all games with pagination, filtering, and sorting
            $page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
            $pageSize = isset($_GET['pageSize']) ? (int)$_GET['pageSize'] : 10;
            $offset = ($page - 1) * $pageSize;
            
            // Build WHERE clause for filtering
            $whereConditions = [];
            $params = [];
            
            // Debug logging
            error_log("Search param received: " . ($_GET['search'] ?? 'NONE'));
            error_log("Page: " . $page . ", PageSize: " . $pageSize);
            
            if (!empty($_GET['search'])) {
                $searchTerm = '%' . $_GET['search'] . '%';
                $whereConditions[] = "(LOWER(title) LIKE LOWER(:search1) OR LOWER(COALESCE(genre, '')) LIKE LOWER(:search2) OR LOWER(platform) LIKE LOWER(:search3))";
                $params[':search1'] = $searchTerm;
                $params[':search2'] = $searchTerm;
                $params[':search3'] = $searchTerm;
                error_log("Search query built with: " . $searchTerm);
            }
            
            if (!empty($_GET['platform'])) {
                $whereConditions[] = "platform = :platform";
                $params[':platform'] = $_GET['platform'];
            }
            
            if (!empty($_GET['status'])) {
                $whereConditions[] = "status = :status";
                $params[':status'] = $_GET['status'];
            }
            
            if (!empty($_GET['genre'])) {
                $whereConditions[] = "COALESCE(genre, '') LIKE :genre";
                $params[':genre'] = '%' . $_GET['genre'] . '%';
            }
            
            $whereClause = !empty($whereConditions) ? 'WHERE ' . implode(' AND ', $whereConditions) : '';
            
            // Build ORDER BY clause for sorting
            $sortBy = $_GET['sortBy'] ?? 'id';
            $sortOrder = isset($_GET['sortOrder']) && strtoupper($_GET['sortOrder']) === 'DESC' ? 'DESC' : 'ASC';
            
            $allowedSortColumns = ['id', 'title', 'platform', 'genre', 'rating', 'price', 'status', 'hours_played', 'created_at'];
            if (!in_array($sortBy, $allowedSortColumns)) {
                $sortBy = 'id';
            }
            
            $orderClause = "ORDER BY $sortBy $sortOrder";
            
            // Get total count for pagination
            $countStmt = $pdo->prepare("SELECT COUNT(*) as total FROM games $whereClause");
            $countStmt->execute($params);
            $totalGames = $countStmt->fetch()['total'];
            
            // Get paginated, filtered, sorted results
            $stmt = $pdo->prepare("
                SELECT * FROM games 
                $whereClause 
                $orderClause 
                LIMIT :limit OFFSET :offset
            ");
            
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->bindValue(':limit', $pageSize, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            
            $stmt->execute();
            $games = $stmt->fetchAll();
            
            error_log("Query returned " . count($games) . " games out of " . $totalGames . " total");
            error_log("WHERE clause: " . $whereClause);
            
            echo json_encode([
                'games' => $games,
                'total' => $totalGames,
                'page' => $page,
                'pageSize' => $pageSize,
                'totalPages' => ceil($totalGames / $pageSize)
            ]);
            break;

    case 'POST':
        $errors = validateGameData($input);
        if (!empty($errors)) {
            http_response_code(400);
            echo json_encode(["error" => "Validation failed", "details" => $errors]);
            break;
        }
        
        // Support both camelCase (from old frontend) and snake_case
        $hoursPlayed = $input['hours_played'] ?? $input['hoursPlayed'] ?? 0;
        
        $stmt = $pdo->prepare("
            INSERT INTO games (title, platform, genre, release_date, rating, price, image_url, status, hours_played, notes) 
            VALUES (:title, :platform, :genre, :release_date, :rating, :price, :image_url, :status, :hours_played, :notes)
        ");
        
        $stmt->execute([
            ':title' => $input['title'],
            ':platform' => $input['platform'],
            ':genre' => $input['genre'] ?? null,
            ':release_date' => $input['release_date'] ?? null,
            ':rating' => $input['rating'] ?? null,
            ':price' => $input['price'] ?? null,
            ':image_url' => $input['image_url'] ?? null,
            ':status' => $input['status'],
            ':hours_played' => $hoursPlayed,
            ':notes' => $input['notes'] ?? null
        ]);
        
        $input['id'] = $pdo->lastInsertId();
        echo json_encode($input);
        break;

    case 'PUT':
        $errors = validateGameData($input, true);
        if (!empty($errors)) {
            http_response_code(400);
            echo json_encode(["error" => "Validation failed", "details" => $errors]);
            break;
        }
        
        $hoursPlayed = $input['hours_played'] ?? $input['hoursPlayed'] ?? 0;
        
        $stmt = $pdo->prepare("
            UPDATE games 
            SET title = :title, platform = :platform, genre = :genre, release_date = :release_date, 
                rating = :rating, price = :price, image_url = :image_url, status = :status, 
                hours_played = :hours_played, notes = :notes 
            WHERE id = :id
        ");
        
        $stmt->execute([
            ':id' => $input['id'],
            ':title' => $input['title'],
            ':platform' => $input['platform'],
            ':genre' => $input['genre'] ?? null,
            ':release_date' => $input['release_date'] ?? null,
            ':rating' => $input['rating'] ?? null,
            ':price' => $input['price'] ?? null,
            ':image_url' => $input['image_url'] ?? null,
            ':status' => $input['status'],
            ':hours_played' => $hoursPlayed,
            ':notes' => $input['notes'] ?? null
        ]);
        
        echo json_encode($input);
        break;

    case 'DELETE':
        $id = $_GET['id'] ?? null;
        if (!$id) {
            http_response_code(400);
            echo json_encode(["error" => "ID is required"]);
            break;
        }
        
        $stmt = $pdo->prepare("DELETE FROM games WHERE id = :id");
        $stmt->execute([':id' => $id]);
        
        echo json_encode(["status" => "success", "message" => "Game deleted successfully"]);
        break;
        
    default:
        http_response_code(405);
        echo json_encode(["error" => "Method not allowed"]);
        break;
    }
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error",
        "details" => $e->getMessage(),
        "query" => isset($_GET['search']) ? "Search: " . $_GET['search'] : "No search query"
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Server error",
        "details" => $e->getMessage()
    ]);
}
?>
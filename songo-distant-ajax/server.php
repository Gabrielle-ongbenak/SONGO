<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

$stateFile = __DIR__ . '/game_state.json';

// Initialiser l'état si le fichier n'existe pas ou est corrompu
function getInitialState() {
    return [
        'board' => array_fill(0, 14, 5),
        'currentPlayer' => 1,
        'gameActive' => true,
        'scores' => [1 => 0, 2 => 0],
        'version' => 0,
        'winner' => null
    ];
}

function loadState($stateFile) {
    if (!file_exists($stateFile)) {
        $state = getInitialState();
        saveState($stateFile, $state);
        return $state;
    }
    $content = file_get_contents($stateFile);
    $state = json_decode($content, true);
    if (!$state) {
        $state = getInitialState();
        saveState($stateFile, $state);
    }
    // Cast string keys of scores to integer
    if (isset($state['scores'])) {
        $tempScores = [];
        foreach ($state['scores'] as $k => $v) {
            $tempScores[intval($k)] = intval($v);
        }
        $state['scores'] = $tempScores;
    }
    return $state;
}

function saveState($stateFile, $state) {
    file_put_contents($stateFile, json_encode($state, JSON_PRETTY_PRINT));
}

$state = loadState($stateFile);

// Si requête GET simple, on renvoie l'état
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    echo json_encode($state);
    exit;
}

// Si requête POST
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (isset($input['action']) && $input['action'] === 'reset') {
        $state = getInitialState();
        $state['version'] = loadState($stateFile)['version'] + 1; // Incrémenter la version
        saveState($stateFile, $state);
        echo json_encode($state);
        exit;
    }
    
    if (isset($input['player']) && isset($input['cupIndex'])) {
        $player = intval($input['player']);
        $cupIndex = intval($input['cupIndex']);
        
        // Logique de validation
        if (!$state['gameActive']) {
            http_response_code(400);
            echo json_encode(['error' => 'La partie est terminée.']);
            exit;
        }
        
        if ($state['currentPlayer'] !== $player) {
            http_response_code(400);
            echo json_encode(['error' => 'Ce n\'est pas votre tour.']);
            exit;
        }
        
        $isJ1 = ($cupIndex >= 7 && $cupIndex <= 13);
        $isJ2 = ($cupIndex >= 0 && $cupIndex <= 6);
        
        if (($player === 1 && !$isJ1) || ($player === 2 && !$isJ2)) {
            http_response_code(400);
            echo json_encode(['error' => 'Sélectionnez une case de votre camp.']);
            exit;
        }
        
        if ($state['board'][$cupIndex] === 0) {
            http_response_code(400);
            echo json_encode(['error' => 'Cette case est vide.']);
            exit;
        }
        
        // Exécuter le coup
        $numSeeds = $state['board'][$cupIndex];
        $state['board'][$cupIndex] = 0;
        
        $path = [7, 8, 9, 10, 11, 12, 13, 6, 5, 4, 3, 2, 1, 0];
        $currentIdxInPath = array_search($cupIndex, $path);
        
        while ($numSeeds > 0) {
            $currentIdxInPath = ($currentIdxInPath + 1) % 14;
            $targetCup = $path[$currentIdxInPath];
            if ($targetCup === $cupIndex) continue;
            
            $state['board'][$targetCup]++;
            $numSeeds--;
        }
        
        $lastCup = $path[$currentIdxInPath];
        
        // Capture
        $isOpponentCup = ($player === 1) ? ($lastCup >= 0 && $lastCup <= 6) : ($lastCup >= 7 && $lastCup <= 13);
        if ($isOpponentCup) {
            $idxInPath = array_search($lastCup, $path);
            $captured = 0;
            $cupsToCapture = [];
            
            while (true) {
                $cup = $path[$idxInPath];
                $isStillOpponent = ($player === 1) ? ($cup >= 0 && $cup <= 6) : ($cup >= 7 && $cup <= 13);
                if (!$isStillOpponent) break;
                
                $seeds = $state['board'][$cup];
                if ($seeds === 2 || $seeds === 3 || $seeds === 4) {
                    $cupsToCapture[] = $cup;
                    $captured += $seeds;
                    $idxInPath = ($idxInPath - 1 + 14) % 14;
                } else {
                    break;
                }
            }
            
            if ($captured > 0) {
                // Règle de famine
                $opponentCups = ($player === 1) ? array_slice($state['board'], 0, 7) : array_slice($state['board'], 7, 7);
                $totalOpponentSeeds = array_sum($opponentCups);
                
                if ($captured < $totalOpponentSeeds) {
                    foreach ($cupsToCapture as $cup) {
                        $state['board'][$cup] = 0;
                    }
                    $state['scores'][$player] += $captured;
                }
            }
        }
        
        // Vérifier fin de partie
        $gameOver = false;
        if ($state['scores'][1] > 35 || $state['scores'][2] > 35) {
            $gameOver = true;
        }
        $remaining = array_sum($state['board']);
        if ($remaining < 6) {
            $gameOver = true;
        }
        
        if ($gameOver) {
            $state['gameActive'] = false;
            $p1Rem = array_sum(array_slice($state['board'], 7, 7));
            $p2Rem = array_sum(array_slice($state['board'], 0, 7));
            $state['scores'][1] += $p1Rem;
            $state['scores'][2] += $p2Rem;
            $state['board'] = array_fill(0, 14, 0);
            
            if ($state['scores'][1] === $state['scores'][2]) {
                $state['winner'] = 'draw';
            } else {
                $state['winner'] = ($state['scores'][1] > $state['scores'][2]) ? 1 : 2;
            }
        } else {
            // Changer de joueur
            $state['currentPlayer'] = ($player === 1) ? 2 : 1;
            
            // Famine ?
            $opponent = $state['currentPlayer'];
            $start = ($opponent === 1) ? 7 : 0;
            $end = ($opponent === 1) ? 13 : 6;
            
            $hasSeeds = false;
            for ($i = $start; $i <= $end; $i++) {
                if ($state['board'][$i] > 0) {
                    $hasSeeds = true;
                    break;
                }
            }
            
            if (!$hasSeeds) {
                // Vérifier si le joueur actif actuel peut le nourrir
                $canFeed = false;
                $pStart = ($state['currentPlayer'] === 1) ? 7 : 0;
                $pEnd = ($state['currentPlayer'] === 1) ? 13 : 6;
                
                for ($i = $pStart; $i <= $pEnd; $i++) {
                    if ($state['board'][$i] > 0) {
                        // Simuler
                        $simSeeds = $state['board'][$i];
                        $simIdx = array_search($i, $path);
                        while ($simSeeds > 0) {
                            $simIdx = ($simIdx + 1) % 14;
                            $target = $path[$simIdx];
                            if ($target === $i) continue;
                            
                            $isOppCup = ($state['currentPlayer'] === 1) ? ($target >= 0 && $target <= 6) : ($target >= 7 && $target <= 13);
                            if ($isOppCup) {
                                $canFeed = true;
                                break 2;
                            }
                            $simSeeds--;
                        }
                    }
                }
                
                if (!$canFeed) {
                    // Fin de partie forcée
                    $state['gameActive'] = false;
                    $p1Rem = array_sum(array_slice($state['board'], 7, 7));
                    $p2Rem = array_sum(array_slice($state['board'], 0, 7));
                    $state['scores'][1] += $p1Rem;
                    $state['scores'][2] += $p2Rem;
                    $state['board'] = array_fill(0, 14, 0);
                    if ($state['scores'][1] === $state['scores'][2]) {
                        $state['winner'] = 'draw';
                    } else {
                        $state['winner'] = ($state['scores'][1] > $state['scores'][2]) ? 1 : 2;
                    }
                }
            }
        }
        
        $state['version']++;
        saveState($stateFile, $state);
        echo json_encode($state);
        exit;
    }
    
    http_response_code(400);
    echo json_encode(['error' => 'Requête invalide.']);
}

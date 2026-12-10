<?php
// OKM 乐谱库 JSON 接口: /okmcat/scores.php?id=xxx 单曲, 无参全部
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=600');
$scores = include __DIR__ . '/scores-data.php';
$id = isset($_GET['id']) ? preg_replace('/[^a-z0-9]/', '', $_GET['id']) : '';
if ($id !== '') {
    foreach ($scores as $s) {
        if ($s['id'] === $id) { echo json_encode(array('ok' => true, 'score' => $s), JSON_UNESCAPED_UNICODE); exit; }
    }
    echo json_encode(array('ok' => false, 'msg' => '乐谱不存在'), JSON_UNESCAPED_UNICODE);
    exit;
}
echo json_encode(array('ok' => true, 'list' => $scores), JSON_UNESCAPED_UNICODE);

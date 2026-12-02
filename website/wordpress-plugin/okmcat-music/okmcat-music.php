<?php
/**
 * Plugin Name:       OkmCat 演奏中心
 * Plugin URI:        https://github.com/XCM-huanyou/OkmCat
 * Description:       为个人中心添加“音乐演奏”页面：保存 OK猫 桌面宠物录制的钢琴演奏、展示演奏列表并在线试听。
 * Version:           1.0.0
 * Author:            小馋猫科技
 * License:           MIT
 * Requires at least: 5.8
 * Requires PHP:      7.4
 */

if (!defined('ABSPATH')) {
    exit;
}

final class OkmCat_Music_Center
{
    const META_KEY  = 'okmcat_musics';
    const MAX_ITEMS = 50;
    const MAX_NOTES = 300;

    public static function init(): void
    {
        add_action('rest_api_init', [__CLASS__, 'register_routes']);
        add_action('template_redirect', [__CLASS__, 'maybe_render_page'], 5);
    }

    /* ------------------------------------------------------------------ */
    /* REST 接口                                                           */
    /* ------------------------------------------------------------------ */

    public static function register_routes(): void
    {
        register_rest_route('okmcat-music/v1', '/save', [
            'methods'             => 'POST',
            'callback'            => [__CLASS__, 'rest_save'],
            'permission_callback' => [__CLASS__, 'require_login'],
        ]);
        register_rest_route('okmcat-music/v1', '/list', [
            'methods'             => 'GET',
            'callback'            => [__CLASS__, 'rest_list'],
            'permission_callback' => [__CLASS__, 'require_login'],
        ]);
        register_rest_route('okmcat-music/v1', '/delete', [
            'methods'             => 'POST',
            'callback'            => [__CLASS__, 'rest_delete'],
            'permission_callback' => [__CLASS__, 'require_login'],
        ]);
    }

    public static function require_login(): bool
    {
        return is_user_logged_in();
    }

    /**
     * 保存演奏。入参 name（演奏名）+ data（app 传来的 base64url 打包数据）。
     */
    public static function rest_save(WP_REST_Request $request)
    {
        $name = sanitize_text_field((string) $request->get_param('name'));
        $name = function_exists('mb_substr') ? mb_substr($name, 0, 50) : substr($name, 0, 150);
        if ($name === '') {
            $name = '未命名演奏';
        }

        $notes = self::decode_payload((string) $request->get_param('data'));
        if ($notes === null) {
            return new WP_Error('okmcat_bad_data', '演奏数据无效或已损坏', ['status' => 400]);
        }

        $duration = 0.0;
        foreach ($notes as $n) {
            $duration = max($duration, ($n[1] + $n[2]) / 100);
        }

        $uid   = get_current_user_id();
        $items = (array) get_user_meta($uid, self::META_KEY, true);

        $item = [
            'id'       => wp_generate_password(10, false),
            'name'     => $name,
            'data'     => (string) $request->get_param('data'),
            'count'    => count($notes),
            'duration' => round($duration, 1),
            'created'  => time(),
        ];
        array_unshift($items, $item);
        $items = array_slice($items, 0, self::MAX_ITEMS);
        update_user_meta($uid, self::META_KEY, $items);

        $item['notes'] = $notes;
        unset($item['data']);
        return ['ok' => true, 'item' => $item];
    }

    public static function rest_list()
    {
        return ['items' => self::get_items_decoded(get_current_user_id())];
    }

    public static function rest_delete(WP_REST_Request $request)
    {
        $id    = sanitize_text_field((string) $request->get_param('id'));
        $uid   = get_current_user_id();
        $items = (array) get_user_meta($uid, self::META_KEY, true);
        $items = array_values(array_filter($items, function ($it) use ($id) {
            return is_array($it) && ($it['id'] ?? '') !== $id;
        }));
        update_user_meta($uid, self::META_KEY, $items);
        return ['ok' => true];
    }

    /* ------------------------------------------------------------------ */
    /* 数据编解码（与 app 端 encodePerformancePayload 对应）                */
    /* 格式: u8 版本, u8 保留, u16 音符数, 每音符 u8 midi + u16 at + u16 dur */
    /* 时间单位为 10ms，小端。返回 [[midi, at10ms, dur10ms], ...] 或 null。 */
    /* ------------------------------------------------------------------ */

    public static function decode_payload(string $b64): ?array
    {
        $b64 = trim($b64);
        if ($b64 === '' || strlen($b64) > 4096) {
            return null;
        }
        $bin = base64_decode(strtr($b64, '-_', '+/') . str_repeat('=', (4 - strlen($b64) % 4) % 4), true);
        if ($bin === false || strlen($bin) < 4) {
            return null;
        }
        $head = unpack('Cver/Cres/vcount', $bin);
        if (!$head || $head['ver'] !== 1 || $head['count'] < 1 || $head['count'] > self::MAX_NOTES) {
            return null;
        }
        if (strlen($bin) !== 4 + $head['count'] * 6) {
            return null;
        }
        $notes = [];
        for ($i = 0; $i < $head['count']; $i++) {
            $n = unpack('Cmidi/vat/vdur', substr($bin, 4 + $i * 6, 6));
            if (!$n || $n['midi'] > 127 || $n['dur'] < 1) {
                return null;
            }
            $notes[] = [$n['midi'], $n['at'], $n['dur']];
        }
        return $notes;
    }

    private static function get_items_decoded(int $uid): array
    {
        $out   = [];
        $items = (array) get_user_meta($uid, self::META_KEY, true);
        foreach ($items as $it) {
            if (!is_array($it)) {
                continue;
            }
            $notes = self::decode_payload((string) ($it['data'] ?? ''));
            if ($notes === null) {
                continue;
            }
            $out[] = [
                'id'       => (string) ($it['id'] ?? ''),
                'name'     => (string) ($it['name'] ?? '未命名演奏'),
                'notes'    => $notes,
                'count'    => (int) ($it['count'] ?? count($notes)),
                'duration' => (float) ($it['duration'] ?? 0),
                'created'  => (int) ($it['created'] ?? 0),
            ];
        }
        return $out;
    }

    /* ------------------------------------------------------------------ */
    /* 个人中心页面  /user/?action=music                                   */
    /* ------------------------------------------------------------------ */

    public static function maybe_render_page(): void
    {
        if (is_admin()) {
            return;
        }
        $path = trim((string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/');
        if ($path !== 'user' || ($_GET['action'] ?? '') !== 'music') {
            return;
        }
        if (!is_user_logged_in()) {
            wp_safe_redirect(wp_login_url(home_url($_SERVER['REQUEST_URI'])));
            exit;
        }
        self::render_page();
        exit;
    }

    private static function render_page(): void
    {
        $uid      = get_current_user_id();
        $items    = self::get_items_decoded($uid);
        $nonce    = wp_create_nonce('wp_rest');
        $incoming = null;
        $incoming_error = false;

        if (isset($_GET['okmcat'])) {
            $decoded = self::decode_payload(sanitize_text_field(wp_unslash((string) $_GET['okmcat'])));
            if ($decoded !== null) {
                $incoming = $decoded;
            } else {
                $incoming_error = true;
            }
        }

        $incoming_b64 = $incoming !== null
            ? sanitize_text_field(wp_unslash((string) $_GET['okmcat']))
            : '';
        $incoming_duration = 0.0;
        if ($incoming !== null) {
            foreach ($incoming as $n) {
                $incoming_duration = max($incoming_duration, ($n[1] + $n[2]) / 100);
            }
        }

        header('Content-Type: text/html; charset=utf-8');
        ?>
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>音乐演奏 - 个人中心</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
    background: #f2f6fd;
    color: #24304a;
    min-height: 100vh;
  }
  .wrap { max-width: 760px; margin: 0 auto; padding: 28px 16px 64px; }
  .page-head { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; }
  .page-head h1 { font-size: 24px; }
  .page-head .sub { color: #7a89a8; font-size: 13px; }
  .page-head a { margin-left: auto; font-size: 13px; color: #3d8bff; text-decoration: none; }
  .page-head a:hover { text-decoration: underline; }
  .card {
    background: #fff; border-radius: 14px; padding: 20px;
    box-shadow: 0 4px 18px rgba(46, 84, 160, .08); margin-bottom: 18px;
  }
  .card h2 { font-size: 16px; margin-bottom: 12px; }
  .stats { color: #5a6d92; font-size: 13px; margin-bottom: 12px; }
  .save-row { display: flex; gap: 10px; flex-wrap: wrap; }
  .save-row input {
    flex: 1; min-width: 200px; padding: 10px 14px; font-size: 14px;
    border: 1.5px solid #d7e2f6; border-radius: 10px; outline: none;
  }
  .save-row input:focus { border-color: #3d8bff; }
  .btn {
    border: none; border-radius: 10px; padding: 10px 22px; font-size: 14px;
    cursor: pointer; background: #3d8bff; color: #fff; transition: filter .15s;
  }
  .btn:hover { filter: brightness(1.08); }
  .btn:disabled { opacity: .5; cursor: default; }
  .btn.ghost { background: #eef3fb; color: #3d8bff; }
  .btn.danger-ghost { background: #fdecec; color: #d64545; }
  #save-msg { font-size: 13px; margin-top: 10px; min-height: 18px; }
  #save-msg.ok { color: #2ba471; }
  #save-msg.err { color: #d64545; }
  .banner { background: #fff7e6; border: 1px solid #ffe1a3; color: #a0742a; border-radius: 10px; padding: 10px 14px; font-size: 13px; margin-bottom: 18px; }
  .music-item {
    display: flex; align-items: center; gap: 12px; padding: 13px 4px;
    border-bottom: 1px solid #edf1f9;
  }
  .music-item:last-child { border-bottom: none; }
  .music-item .meta { flex: 1; min-width: 0; }
  .music-item .name { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .music-item .info { font-size: 12px; color: #8a99b8; margin-top: 3px; }
  .icon-btn {
    width: 34px; height: 34px; border-radius: 50%; border: 1px solid #d7e2f6;
    background: #fff; cursor: pointer; font-size: 13px; color: #3d8bff;
    display: inline-flex; align-items: center; justify-content: center; flex: none;
  }
  .icon-btn:hover { background: #eef3fb; }
  .icon-btn.del { color: #d64545; }
  .empty { text-align: center; color: #8a99b8; font-size: 14px; padding: 36px 0; }
  .empty a { color: #3d8bff; text-decoration: none; }
  #list li.playing .name { color: #3d8bff; }
  .toast {
    position: fixed; left: 50%; bottom: 32px; transform: translateX(-50%);
    background: #24304a; color: #fff; padding: 10px 20px; border-radius: 10px;
    font-size: 13px; opacity: 0; pointer-events: none; transition: opacity .25s;
  }
  .toast.show { opacity: .95; }
</style>
</head>
<body>
<div class="wrap">
  <div class="page-head">
    <h1>🎹 音乐演奏</h1>
    <span class="sub">OK猫 钢琴演奏中心</span>
    <a href="<?php echo esc_url(home_url('/okmcat/')); ?>" target="_blank" rel="noopener">去录一段 →</a>
  </div>

  <?php if ($incoming_error) : ?>
    <div class="banner">⚠️ 链接里的演奏数据无效或已损坏，请回 OK猫 重新录制后再保存。</div>
  <?php endif; ?>

  <?php if ($incoming !== null) : ?>
  <div class="card" id="save-card">
    <h2>保存新演奏</h2>
    <div class="stats">🎵 <?php echo count($incoming); ?> 个音符 · ⏱ <?php echo round($incoming_duration, 1); ?> 秒</div>
    <div class="save-row">
      <input id="name-input" type="text" maxlength="50" placeholder="输入演奏名，如：小星星">
      <button class="btn" id="btn-save" type="button">保存到个人中心</button>
    </div>
    <div id="save-msg"></div>
  </div>
  <?php endif; ?>

  <div class="card">
    <h2>演奏列表</h2>
    <ul id="list"></ul>
    <div class="empty" id="empty-tip" hidden>
      还没有保存过演奏。<a href="<?php echo esc_url(home_url('/okmcat/')); ?>" target="_blank" rel="noopener">打开在线 OK猫</a>，开启演奏模式录一段吧～
    </div>
  </div>
</div>
<div class="toast" id="toast"></div>

<script>
(function () {
  'use strict';
  var REST = <?php echo wp_json_encode(esc_url_raw(rest_url('okmcat-music/v1/'))); ?>;
  var NONCE = <?php echo wp_json_encode($nonce); ?>;
  var INCOMING_B64 = <?php echo wp_json_encode($incoming_b64); ?>;
  var INCOMING = <?php echo wp_json_encode($incoming, JSON_UNESCAPED_UNICODE); ?>;
  var ITEMS = <?php echo wp_json_encode($items, JSON_UNESCAPED_UNICODE); ?>;

  var listEl = document.getElementById('list');
  var emptyTip = document.getElementById('empty-tip');
  var toastEl = document.getElementById('toast');
  var playingId = null;
  var stopPlayer = null;

  function fmtDate(ts) {
    var d = new Date(ts * 1000);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function api(path, body) {
    return fetch(REST + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-WP-Nonce': NONCE
      },
      credentials: 'same-origin',
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error((j && j.message) || ('请求失败 (' + r.status + ')'));
        return j;
      });
    });
  }

  /* ---------------- 播放器（与 app 端 WebAudio 钢琴同系简化版） ---------------- */
  function createPlayer() {
    var ctx = null, master = null, noiseBuf = null, timers = [];
    function ensureCtx() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5;
      comp.attack.value = 0.004; comp.release.value = 0.18;
      master = ctx.createGain(); master.gain.value = 0.9;
      master.connect(comp); comp.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 0.05);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      return true;
    }
    function noteOn(midi, when, durSec) {
      var f = 440 * Math.pow(2, (midi - 69) / 12);
      var out = ctx.createGain();
      var peak = 0.22;
      var decaySec = Math.max(0.85, Math.min(2.9, 3.1 - (midi - 42) * 0.032));
      out.gain.setValueAtTime(0.0001, when);
      out.gain.linearRampToValueAtTime(peak, when + 0.005);
      out.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.001), when + decaySec);
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = Math.min(9000, 1400 + 0.85 * 3600 + f * 0.6);
      filter.Q.value = 0.4;
      out.connect(filter); filter.connect(master);
      var partials = [1, 0.42, 0.2, 0.1, 0.05];
      var oscs = [];
      for (var n = 1; n <= partials.length; n++) {
        var osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f * n * Math.sqrt(1 + (0.00012 + (midi < 55 ? 0.00022 : 0.00006)) * n * n);
        osc.detune.value = (Math.random() - 0.5) * 3.2;
        var g = ctx.createGain();
        g.gain.value = partials[n - 1] * (n === 1 ? 1 : 1.14);
        osc.connect(g); g.connect(out);
        osc.start(when);
        osc.stop(when + Math.min(decaySec, Math.max(durSec, 0.3)) + 0.2);
        oscs.push(osc);
      }
      var noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      var nf = ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = Math.min(6000, 1800 + f * 1.5); nf.Q.value = 0.9;
      var ng = ctx.createGain();
      ng.gain.setValueAtTime(0.11 * 0.85, when);
      ng.gain.exponentialRampToValueAtTime(0.0004, when + 0.045);
      noise.connect(nf); nf.connect(ng); ng.connect(out);
      noise.start(when); noise.stop(when + 0.06);
    }
    return {
      play: function (notes) {
        if (!ensureCtx()) { toast('当前浏览器不支持音频播放'); return; }
        this.stop();
        var t0 = ctx.currentTime + 0.08;
        notes.forEach(function (n) {
          noteOn(n[0], t0 + n[1] / 100, n[2] / 100);
        });
        var total = 0;
        notes.forEach(function (n) { total = Math.max(total, (n[1] + n[2]) / 100); });
        var self = this;
        timers.push(setTimeout(function () {
          if (stopPlayer === self.stop.bind(self)) { playingId = null; stopPlayer = null; render(); }
        }, (total + 1.2) * 1000));
      },
      stop: function () {
        timers.forEach(clearTimeout);
        timers = [];
        if (master && ctx) {
          var old = master;
          master = ctx.createGain();
          master.gain.value = 0.9;
          master.connect(ctx.destination);
          old.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
          setTimeout(function () { try { old.disconnect(); } catch (e) {} }, 400);
        }
      }
    };
  }

  /* ---------------- 列表渲染 ---------------- */
  function render() {
    listEl.textContent = '';
    emptyTip.hidden = ITEMS.length > 0;
    ITEMS.forEach(function (it) {
      var li = document.createElement('li');
      li.className = 'music-item' + (playingId === it.id ? ' playing' : '');

      var meta = document.createElement('div');
      meta.className = 'meta';
      var nameEl = document.createElement('div');
      nameEl.className = 'name';
      nameEl.textContent = it.name;
      var info = document.createElement('div');
      info.className = 'info';
      info.textContent = '🎵 ' + it.count + ' 音符 · ⏱ ' + it.duration.toFixed(1) + ' 秒 · ' + fmtDate(it.created);
      meta.appendChild(nameEl);
      meta.appendChild(info);

      var playBtn = document.createElement('button');
      playBtn.className = 'icon-btn';
      playBtn.type = 'button';
      playBtn.title = '试听';
      playBtn.textContent = playingId === it.id ? '■' : '▶';
      playBtn.addEventListener('click', function () {
        if (playingId === it.id) {
          if (stopPlayer) stopPlayer();
          playingId = null; stopPlayer = null;
        } else {
          var player = createPlayer();
          player.play(it.notes);
          playingId = it.id;
          stopPlayer = player.stop.bind(player);
        }
        render();
      });

      var delBtn = document.createElement('button');
      delBtn.className = 'icon-btn del';
      delBtn.type = 'button';
      delBtn.title = '删除';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', function () {
        if (!confirm('确定删除《' + it.name + '》吗？')) return;
        api('delete', { id: it.id }).then(function () {
          if (playingId === it.id && stopPlayer) { stopPlayer(); playingId = null; stopPlayer = null; }
          ITEMS = ITEMS.filter(function (x) { return x.id !== it.id; });
          render();
          toast('已删除');
        }).catch(function (e) { toast(e.message); });
      });

      li.appendChild(meta);
      li.appendChild(playBtn);
      li.appendChild(delBtn);
      listEl.appendChild(li);
    });
  }

  /* ---------------- 保存流程 ---------------- */
  var btnSave = document.getElementById('btn-save');
  if (btnSave) {
    var nameInput = document.getElementById('name-input');
    var saveMsg = document.getElementById('save-msg');
    nameInput.focus();
    btnSave.addEventListener('click', function () {
      var name = nameInput.value.trim() || '未命名演奏';
      btnSave.disabled = true;
      saveMsg.className = '';
      saveMsg.textContent = '保存中…';
      api('save', { name: name, data: INCOMING_B64 }).then(function (res) {
        saveMsg.className = 'ok';
        saveMsg.textContent = '✅ 已保存到个人中心';
        ITEMS.unshift(res.item);
        render();
        if (window.history && history.replaceState) {
          history.replaceState(null, '', window.location.pathname + '?action=music');
        }
        setTimeout(function () {
          var card = document.getElementById('save-card');
          if (card) card.style.display = 'none';
        }, 1500);
      }).catch(function (e) {
        saveMsg.className = 'err';
        saveMsg.textContent = '保存失败：' + e.message;
      }).then(function () {
        btnSave.disabled = false;
      });
    });
  }

  render();
  if (INCOMING) toast('检测到一段演奏，输入名字即可保存');
})();
</script>
</body>
</html>
        <?php
    }
}

OkmCat_Music_Center::init();

(() => {
  'use strict';

  const DATA_URL = 'data.json';
  const RELOAD_MS = 2 * 60 * 1000;      // 2分ごとにデータを読み直す
  const STALE_MIN = 40;                 // これより古いと「データが古いかも」

  const $ = (id) => document.getElementById(id);
  const tempEl = $('temp'), humEl = $('hum');
  const tempHint = $('temp-hint'), humHint = $('hum-hint');
  const bubble = $('bubble'), chara = $('chara'), effects = $('effects');
  const updatedEl = $('updated'), staleEl = $('stale');

  // 動作確認用: ?t=15&h=50 のように付けると、その値で表示します
  const params = new URLSearchParams(location.search);
  const demo = params.has('t') || params.has('h')
    ? { temperature: Number(params.get('t') ?? 22), humidity: Number(params.get('h') ?? 50), updated_at: new Date().toISOString() }
    : null;

  /* ---------- 状態ごとの設定 ---------- */
  const MOODS = {
    cold:  { lines: ['さむいよ〜ブルブル', 'こごえちゃう〜', 'だんぼう つけて〜'] },
    hot:   { lines: ['あつい〜…とけちゃう〜', 'バテバテ〜…', 'すずしくして〜'] },
    dry:   { lines: ['お水ちょうだい〜', 'カラカラだよ〜', 'おはだ カサカサ〜'] },
    calm:  { lines: ['のんびり〜', 'ちょうどいいね〜', 'ゆ〜らゆら〜'] },
    happy: { lines: ['しっとり最高〜！', 'ごきげん♪', 'じめじめ だいすき〜！'] },
  };

  function moodOf(t, h) {
    // 温度がつらいときは温度を優先、そうでなければ湿度で決める
    if (t < 18) return 'cold';
    if (t >= 28) return 'hot';
    if (h < 40) return 'dry';
    if (h > 60) return 'happy';
    return 'calm';
  }

  function humMood(h) {
    if (h < 40) return 'dry';
    if (h > 60) return 'happy';
    return 'calm';
  }

  let mood = 'loading';
  let lastData = null;
  let lineIndex = 0;

  function setBubble(text) {
    if (bubble.textContent === text) return;
    bubble.textContent = text;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
  }

  function speech() {
    const m = MOODS[mood];
    if (!m) return;
    let text = m.lines[lineIndex % m.lines.length];
    // 温度で動きが決まっているときは、湿度のひとことも添える
    if (lastData && (mood === 'cold' || mood === 'hot')) {
      const hm = humMood(lastData.humidity);
      if (hm === 'dry' && lineIndex % 2 === 1) text = 'お水もちょうだい〜';
      if (hm === 'happy' && lineIndex % 2 === 1) text = 'しっとりは うれしいけど〜';
    }
    setBubble(text);
  }

  function setMood(next) {
    if (next === mood) return;
    document.body.classList.remove('mood-' + mood);
    document.body.classList.add('mood-' + next);
    mood = next;
    lineIndex = 0;
    speech();
  }

  /* ---------- 表示 ---------- */
  const pad = (n) => String(n).padStart(2, '0');

  function formatTime(d) {
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const day = sameDay ? '' : `${d.getMonth() + 1}/${d.getDate()} `;
    const mins = Math.max(0, Math.floor((now - d) / 60000));
    const ago = mins < 1 ? 'たった今' : mins < 60 ? `${mins}分前` : `${Math.floor(mins / 60)}時間前`;
    return `${day}${hm}(${ago})`;
  }

  function render() {
    if (!lastData) return;
    const { temperature: t, humidity: h } = lastData;
    tempEl.textContent = t.toFixed(1);
    humEl.textContent = String(Math.round(h));
    tempHint.textContent = t < 18 ? 'さむい' : t >= 28 ? 'あつい' : 'ちょうどいい';
    humHint.textContent = h < 40 ? 'カラカラ' : h > 60 ? 'しっとり' : 'ちょうどいい';

    const d = new Date(lastData.updated_at);
    if (isNaN(d)) {
      updatedEl.textContent = '--';
      staleEl.hidden = true;
    } else {
      updatedEl.textContent = formatTime(d);
      staleEl.hidden = (Date.now() - d) / 60000 < STALE_MIN;
    }
    setMood(moodOf(t, h));
  }

  async function load() {
    if (demo) { lastData = demo; render(); return; }
    try {
      const res = await fetch(`${DATA_URL}?_=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      const t = Number(data.temperature), h = Number(data.humidity);
      if (!Number.isFinite(t) || !Number.isFinite(h)) throw new Error('bad data');
      lastData = { temperature: t, humidity: h, updated_at: data.updated_at };
      render();
    } catch (e) {
      if (!lastData) {
        setMood('error');
        setBubble('データを まってるよ〜');
      }
      // 前のデータがあればそのまま表示(古ければ「データが古いかも」が出る)
      render();
    }
  }

  /* ---------- 演出 ---------- */
  const rand = (a, b) => a + Math.random() * (b - a);

  function spawn(char, cls, x, y, vars = {}) {
    const el = document.createElement('span');
    el.className = 'fx ' + cls;
    el.textContent = char;
    el.style.left = x + '%';
    el.style.top = y + '%';
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
    el.addEventListener('animationend', () => el.remove());
    effects.appendChild(el);
  }

  function effectTick() {
    if (document.hidden) return;
    switch (mood) {
      case 'cold':
        spawn(Math.random() < 0.8 ? '❄️' : '⛄', 'fall', rand(5, 95), 0, { '--dur': rand(5, 9) + 's', '--dx': rand(-8, 8) + 'vmin' });
        break;
      case 'hot':
        if (Math.random() < 0.7) {
          const left = Math.random() < 0.5;
          spawn('💦', 'fling', left ? rand(30, 38) : rand(60, 68), rand(28, 40),
            { '--dx': (left ? -1 : 1) * rand(4, 10) + 'vmin', '--dy': rand(6, 14) + 'vmin' });
        } else {
          spawn('🔥', 'rise', rand(10, 90), rand(75, 90), { '--dur': '3s', '--dx': rand(-4, 4) + 'vmin' });
        }
        break;
      case 'dry':
        spawn('💨', 'puff', rand(30, 70), rand(82, 92), { '--dx': rand(-8, 8) + 'vmin' });
        if (Math.random() < 0.25) spawn('💧', 'rise', rand(65, 80), rand(30, 45), { '--dur': '2.5s', '--dx': '2vmin' });
        break;
      case 'happy':
        spawn(Math.random() < 0.55 ? '💧' : (Math.random() < 0.5 ? '♪' : '🎵'), 'rise', rand(10, 90), rand(60, 90),
          { '--dur': rand(2.5, 4) + 's', '--dx': rand(-6, 6) + 'vmin' });
        break;
      case 'calm':
        if (Math.random() < 0.15) spawn('🫧', 'rise', rand(20, 80), rand(70, 90), { '--dur': '5s', '--dx': rand(-4, 4) + 'vmin' });
        break;
    }
  }

  const FX_MS = { cold: 350, hot: 500, dry: 300, happy: 400, calm: 900 };
  let fxTimer = 0;
  (function fxLoop() {
    effectTick();
    fxTimer = setTimeout(fxLoop, FX_MS[mood] || 1000);
  })();

  // のんびりのときは、たまに手を振る
  function maybeWave() {
    if (mood === 'calm' && !document.hidden) {
      chara.classList.remove('waving');
      void chara.offsetWidth;
      chara.classList.add('waving');
      setBubble(Math.random() < 0.5 ? 'やっほ〜！' : 'おつかれさま〜');
      setTimeout(() => { chara.classList.remove('waving'); speech(); }, 2600);
    }
    setTimeout(maybeWave, rand(9000, 18000));
  }
  setTimeout(maybeWave, 6000);

  // セリフを時々かえる
  setInterval(() => {
    if (chara.classList.contains('waving')) return;
    lineIndex++;
    speech();
  }, 8000);

  // ムニスケをタッチするとちょっと反応
  chara.addEventListener('click', () => {
    lineIndex++;
    speech();
  });

  /* ---------- ウィンドウの大きさを覚える ---------- */
  // パソコンにアプリとして入れたとき、前回のウィンドウの大きさ・位置で開く
  // (Edge は自分で覚えてくれるが、Chrome は覚えないことがあるため)
  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: window-controls-overlay)').matches;
  const isDesktop = !/iPad|iPhone|Android/i.test(navigator.userAgent) && navigator.maxTouchPoints < 2;
  if (standalone && isDesktop) {
    const KEY = 'munisuke-ondo-window';
    try {
      const w = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (w && w.width >= 200 && w.height >= 200) {
        const width = Math.min(w.width, screen.availWidth);
        const height = Math.min(w.height, screen.availHeight);
        if (Math.abs(window.outerWidth - width) > 8 || Math.abs(window.outerHeight - height) > 8) {
          window.resizeTo(width, height);
        }
        if (Number.isFinite(w.x) && Number.isFinite(w.y)) window.moveTo(w.x, w.y);
      }
    } catch (e) { /* 覚えたサイズが使えなければそのまま */ }

    let saveTimer = 0;
    const save = () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        try {
          localStorage.setItem(KEY, JSON.stringify({
            width: window.outerWidth, height: window.outerHeight, x: window.screenX, y: window.screenY,
          }));
        } catch (e) { /* 保存できなくても動作には影響なし */ }
      }, 500);
    };
    window.addEventListener('resize', save);
    setInterval(() => {   // 位置だけ動かしたときも覚える
      if (!document.hidden) save();
    }, 5000);
    window.addEventListener('pagehide', () => {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          width: window.outerWidth, height: window.outerHeight, x: window.screenX, y: window.screenY,
        }));
      } catch (e) { /* 何もしない */ }
    });
  }

  /* ---------- 長時間つけっぱなし対策 ---------- */
  // 画像が読めていなければ読み直す
  const img = chara.querySelector('img');
  setInterval(() => {
    if (img.complete && img.naturalWidth === 0) img.src = img.src.split('?')[0] + '?r=' + Date.now();
  }, 60 * 1000);
  // 6時間ごとにページごと読み直して、表示の乱れをリセットする
  const startedAt = Date.now();
  setInterval(() => {
    if (Date.now() - startedAt > 6 * 60 * 60 * 1000 && navigator.onLine !== false) location.reload();
  }, 10 * 60 * 1000);
  img.addEventListener('error', () => {
    setTimeout(() => { img.src = img.src.split('?')[0] + '?r=' + Date.now(); }, 30 * 1000);
  });

  /* ---------- 起動 ---------- */
  // パソコン等に「アプリとしてインストール」できるようにする
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
  }
  load();
  setInterval(load, RELOAD_MS);
  setInterval(render, 30 * 1000);      // 「◯分前」を更新
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();

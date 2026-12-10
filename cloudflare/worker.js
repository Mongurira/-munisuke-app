// ムニスケ温湿度計: 10分ごとに GitHub Actions の「データ取得」を起動する Cloudflare Worker
//
// - Cron Trigger(*/10 * * * *)で動き、GitHub API の workflow_dispatch を呼ぶだけ
// - GitHub のトークンは Worker の暗号化シークレット GH_TOKEN に保存する(コードやログには出さない)
//   トークンは fine-grained、対象は -munisuke-app のみ、権限は Actions: Read and write のみ
// - SwitchBot のトークン・シークレットはここでは扱わない(GitHub のシークレットの中だけで使う)
// - URL にアクセスされても何もしない(404 を返す)ので、外から起動されることはない

const OWNER = 'Mongurira';
const REPO = '-munisuke-app';
const WORKFLOW = 'switchbot.yml';

async function dispatch(env) {
  if (!env.GH_TOKEN) {
    console.log('GH_TOKEN が設定されていません');
    return;
  }
  const res = await fetch(
    `https://api.github.com/repos/${OWNER}/${REPO}/actions/workflows/${WORKFLOW}/dispatches`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GH_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
        'User-Agent': 'munisuke-ondo-cron',
      },
      body: JSON.stringify({ ref: 'main' }),
    }
  );
  // 結果は状態コードだけ記録する(応答本文やトークンは出さない)
  if (res.status === 204) {
    console.log('起動しました (204)');
  } else {
    console.log(`起動に失敗しました (HTTP ${res.status})`);
    throw new Error(`dispatch failed: HTTP ${res.status}`); // Cloudflare の画面で失敗として見えるようにする
  }
}

export default {
  async scheduled(event, env, ctx) {
    await dispatch(env);
  },
  async fetch() {
    return new Response('Not Found', { status: 404 });
  },
};

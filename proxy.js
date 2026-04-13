/**
 * GIANT CTRL — Local Proxy Server
 *
 * AI 스크립트 생성기 + 정적 파일 서버
 * Claude Code CLI를 통해 스크립트를 자동 생성합니다.
 *
 * 사용법: node proxy.js
 * 접속: http://localhost:3001/ai-dashboard.html
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = process.env.PORT || 3001;
const ROOT = __dirname;

// ── Instagram Graph API Config ──
const IG_TOKEN = process.env.IG_TOKEN || 'EAAdjskKYvuABRGJ2mP3ow5oo2EZBai7TqBAaJ7jxMffakNCFbIKn03OCXNnx8fyUZB1RqNY5pPfX2ZBqS531W0iGk1AymlgIdC2i4d39ZAxJPgPZBcmqvuWjg993yNeR265ZAyRZAM6p6dOE4QG6t4cCeMlKFF7AtZBDU65wCPAE9ZCfIhJAzsK9tbHzupuprGGO9DJwxy7fHVUZA0AC9iutKyBm4G7FF4Qwzy0ho2kDxYbBr25yEP2AZDZD';
const IG_API_VERSION = 'v19.0';

// Helper: HTTPS GET returning JSON
function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, r => {
      let d = '';
      r.on('data', c => d += c);
      r.on('end', () => {
        try { resolve(JSON.parse(d)); }
        catch (e) { reject(new Error('JSON parse error: ' + d.substring(0, 200))); }
      });
    }).on('error', reject);
  });
}

// MIME types
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // ── GET /api/instagram — Server-side Meta Graph API proxy (CORS 우회) ──
  if (req.method === 'GET' && req.url.startsWith('/api/instagram')) {
    (async () => {
      try {
        console.log('[IG] Instagram 데이터 요청 시작...');

        // Step 1: 내 Facebook 페이지 목록 → Instagram Business Account ID
        const pages = await fetchJSON(
          `https://graph.facebook.com/${IG_API_VERSION}/me/accounts?fields=id,name,instagram_business_account&access_token=${IG_TOKEN}`
        );

        if (pages.error) {
          throw new Error(pages.error.message);
        }

        // 첫 번째 페이지의 IG Business Account
        const page = (pages.data || []).find(p => p.instagram_business_account);
        if (!page) {
          throw new Error('Instagram Business Account가 연결된 Facebook 페이지를 찾을 수 없습니다.');
        }

        const igId = page.instagram_business_account.id;
        console.log(`[IG] IG Business Account ID: ${igId}`);

        // Step 2: 프로필 정보 + 최근 미디어
        const [profile, media] = await Promise.all([
          fetchJSON(
            `https://graph.facebook.com/${IG_API_VERSION}/${igId}?fields=username,name,biography,followers_count,follows_count,media_count,profile_picture_url&access_token=${IG_TOKEN}`
          ),
          fetchJSON(
            `https://graph.facebook.com/${IG_API_VERSION}/${igId}/media?fields=id,caption,media_type,media_url,thumbnail_url,timestamp,like_count,comments_count,permalink&limit=12&access_token=${IG_TOKEN}`
          ),
        ]);

        if (profile.error) throw new Error(profile.error.message);

        // Step 3: 각 미디어의 insights (reach, impressions)
        const mediaWithInsights = await Promise.all(
          (media.data || []).map(async (m) => {
            try {
              const ins = await fetchJSON(
                `https://graph.facebook.com/${IG_API_VERSION}/${m.id}/insights?metric=reach,impressions&access_token=${IG_TOKEN}`
              );
              const reach = (ins.data || []).find(d => d.name === 'reach');
              const impressions = (ins.data || []).find(d => d.name === 'impressions');
              return {
                ...m,
                reach: reach ? reach.values[0].value : 0,
                impressions: impressions ? impressions.values[0].value : 0,
              };
            } catch {
              return { ...m, reach: 0, impressions: 0 };
            }
          })
        );

        // Step 4: 계정 인사이트 (최근 30일)
        let accountInsights = {};
        try {
          const ai = await fetchJSON(
            `https://graph.facebook.com/${IG_API_VERSION}/${igId}/insights?metric=reach,impressions,follower_count&period=day&since=${Math.floor(Date.now()/1000) - 30*86400}&until=${Math.floor(Date.now()/1000)}&access_token=${IG_TOKEN}`
          );
          if (ai.data) {
            ai.data.forEach(m => {
              accountInsights[m.name] = m.values;
            });
          }
        } catch (e) {
          console.log('[IG] 계정 인사이트 조회 실패 (무시):', e.message);
        }

        // 응답 조합
        const result = {
          profile,
          media: mediaWithInsights,
          accountInsights,
          fetchedAt: new Date().toISOString(),
        };

        console.log(`[IG] ✅ 완료 — ${profile.username}, 팔로워 ${profile.followers_count}, 미디어 ${mediaWithInsights.length}건`);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));

      } catch (err) {
        console.error('[IG] ❌ 오류:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: err.message }));
      }
    })();
    return;
  }

  // POST /generate — AI Script Generation via Claude CLI
  if (req.method === 'POST' && req.url === '/generate') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { prompt, system } = JSON.parse(body);

        const fullPrompt = system
          ? `${system}\n\n${prompt}`
          : prompt;

        console.log(`[GENERATE] 스크립트 생성 요청: ${prompt.substring(0, 80)}...`);

        const claude = spawn('claude', ['-p'], {
          stdio: ['pipe', 'pipe', 'pipe'],
        });

        let output = '';
        let error = '';

        claude.stdout.on('data', data => output += data.toString());
        claude.stderr.on('data', data => error += data.toString());

        claude.on('close', code => {
          if (code === 0 && output) {
            console.log(`[GENERATE] ✅ 생성 완료 (${output.length} chars)`);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ script: output.trim() }));
          } else {
            console.error(`[GENERATE] ❌ 오류:`, error || `exit code ${code}`);
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
              error: 'Claude CLI 호출 실패',
              detail: error || `exit code: ${code}`
            }));
          }
        });

        claude.on('error', err => {
          console.error(`[GENERATE] ❌ spawn 오류:`, err.message);
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({
            error: 'Claude CLI를 찾을 수 없습니다. Claude Code가 설치되어 있는지 확인하세요.',
            detail: err.message
          }));
        });

        claude.stdin.write(fullPrompt);
        claude.stdin.end();

      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'JSON 파싱 실패', detail: e.message }));
      }
    });
    return;
  }

  // Static file serving
  let filePath = req.url === '/' ? '/ai-dashboard.html' : req.url;
  filePath = path.join(ROOT, filePath.split('?')[0]);

  // Security: prevent directory traversal
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const ext = path.extname(filePath);
  const contentType = MIME[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>404 — 파일을 찾을 수 없습니다</h1>');
      } else {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║   GIANT CTRL — AI Operations Dashboard   ║');
  console.log('  ╠══════════════════════════════════════════╣');
  console.log(`  ║   Server: http://localhost:${PORT}          ║`);
  console.log(`  ║   Dashboard: http://localhost:${PORT}/      ║`);
  console.log('  ║   AI Generate: POST /generate            ║');
  console.log('  ╚══════════════════════════════════════════╝');
  console.log('');
  console.log('  Ctrl+C 로 종료');
  console.log('');
});

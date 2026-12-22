// End-to-end check of the BUILT server over HTTP, against a throwaway database.
// Run after `pnpm build`: pnpm smoke
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = 4399;
const base = `http://127.0.0.1:${port}`;
const work = mkdtempSync(join(tmpdir(), 'locuyen-smoke-'));
const password = 'smoke-test-password';
const env = {
  ...process.env,
  HOST: '127.0.0.1',
  PORT: String(port),
  SITE_URL: base,
  DATABASE_PATH: join(work, 'app.db'),
  UPLOAD_DIR: join(work, 'uploads'),
  SESSION_SECRET: 'smoke-'.repeat(8),
  SEED_TEST_PASSWORD: password,
  SITE_NOINDEX: 'true',
  FORUM_PREMODERATION: 'true',
  SMTP_URL: '',
};

const seeded = spawnSync(process.execPath, ['scripts/db-seed.mjs', '--sample'], {
  env: { ...env, NODE_ENV: 'development' },
  stdio: 'inherit',
});
assert.equal(seeded.status, 0, 'seeding failed');

const server = spawn(process.execPath, ['dist/server/entry.mjs'], {
  env: { ...env, NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'pipe'],
});
let errors = '';
server.stderr.on('data', (chunk) => (errors += chunk));

/** A browser with a cookie jar. */
function client() {
  const jar = new Map();
  const request = async (path, options = {}) => {
    const response = await fetch(base + path, {
      redirect: 'manual',
      ...options,
      headers: {
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
        ...options.headers,
      },
    });
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      const value = pair.slice(at + 1);
      if (value && value !== 'deleted') jar.set(pair.slice(0, at), value);
      else jar.delete(pair.slice(0, at));
    }
    response.body_ = await response.text();
    return response;
  };
  const csrf = async (path) => {
    const page = await request(path);
    const token = page.body_.match(/name="_csrf" value="([\w-]+)"/)?.[1];
    assert.ok(token, `no CSRF field on ${path} (status ${page.status})`);
    return token;
  };
  /** Submits a form found on `from` to `path`. */
  const post = async (path, fields, { from = path, files = {}, origin = base } = {}) => {
    const body = new FormData();
    body.set('_csrf', await csrf(from));
    for (const [key, value] of Object.entries(fields)) body.set(key, value);
    for (const [key, file] of Object.entries(files)) body.set(key, file, file.name);
    return request(path, { method: 'POST', body, headers: { origin } });
  };
  const signIn = async (email) => {
    const response = await post('/dang-nhap', { email, password });
    assert.equal(response.status, 303, `login failed for ${email}: ${response.status}`);
  };
  return { request, post, csrf, signIn };
}

let steps = 0;
async function check(name, run) {
  await run();
  steps++;
  console.log(`ok  ${name}`);
}

try {
  for (let i = 0; ; i++) {
    try {
      await fetch(`${base}/robots.txt`);
      break;
    } catch {
      assert.ok(i < 100, `server did not start\n${errors}`);
      await new Promise((done) => setTimeout(done, 100));
    }
  }

  const guest = client();
  const editor = client();
  const manager = client();
  const member = client();
  const admin = client();

  await check('public pages render', async () => {
    const paths = [
      '/',
      '/thong-tin',
      '/thong-bao',
      '/tin-tuc',
      '/giang-phap',
      '/khoa-tu',
      '/tu-thien',
      '/kinh',
      '/kinh/sam-hoi',
      '/ram-le',
      '/quan-chay',
      '/lien-he',
      '/dien-dan',
      '/dien-dan/1',
      '/tim-kiem?q=khoa+tu',
      '/dang-nhap',
      '/dang-ky',
      '/quen-mat-khau',
      '/dat-lai-mat-khau?token=x',
      '/khoa-tu/mot-ngay-an-lac',
      '/giang-phap/trinh-phat-video',
      '/sitemap.xml',
    ];
    for (const path of paths) {
      const response = await guest.request(path);
      assert.equal(response.status, 200, `${path} -> ${response.status}\n${errors}`);
    }
    for (const path of ['/khong-co', '/tin-tuc/khong-co', '/kinh/khong-co', '/dien-dan/999']) {
      assert.equal((await guest.request(path)).status, 404, path);
    }
  });

  await check('security headers, noindex and guarded routes', async () => {
    const home = await guest.request('/');
    assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
    assert.match(home.body_, /name="robots" content="noindex/);
    assert.match((await guest.request('/robots.txt')).body_, /Disallow: \//);
    // Other spellings of an admin URL must never render it.
    for (const path of ['//quan-tri', '///quan-tri/tai-khoan', '/quan%2Dtri/nhat-ky']) {
      const status = (await guest.request(path)).status;
      assert.ok([301, 302, 403, 404].includes(status), `${path} -> ${status}`);
    }
    const redirected = await guest.request('/quan-tri');
    assert.equal(redirected.status, 302);
    assert.match(redirected.headers.get('location'), /^\/dang-nhap/);
  });

  await check('CSRF token and Origin are enforced', async () => {
    const body = new URLSearchParams({ name: 'x' });
    const noToken = await guest.request('/lien-he', { method: 'POST', body });
    assert.equal(noToken.status, 403);
    const foreign = await guest.post('/lien-he', {}, { origin: 'https://evil.example' });
    assert.equal(foreign.status, 403);
  });

  await check('contact and registration forms', async () => {
    const fields = { name: 'Khách Thử', phone: '0900000009', consent: 'on', message: 'Chào' };
    const contact = await guest.post('/lien-he', fields);
    assert.equal(contact.status, 303);
    const course = await guest.post('/khoa-tu/mot-ngay-an-lac', fields);
    assert.equal(course.status, 303);
    const invalid = await guest.post('/lien-he', { ...fields, phone: '1' });
    assert.equal(invalid.status, 400);
    assert.match(invalid.body_, /10 chữ số/);
  });

  await check('four roles sign in with HttpOnly cookies', async () => {
    await editor.signIn('editor@example.test');
    await manager.signIn('manager@example.test');
    await member.signIn('member@example.test');
    await admin.signIn('admin@example.test');
    const fresh = client();
    const response = await fresh.post('/dang-nhap', { email: 'member@example.test', password });
    const cookie = response.headers.getSetCookie().find((line) => line.startsWith('lu_session='));
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
  });

  await check('each role reaches only its own admin pages', async () => {
    const matrix = {
      '/quan-tri': [403, 200, 200, 200],
      '/quan-tri/bai-viet': [403, 200, 200, 200],
      '/quan-tri/dien-dan': [403, 403, 200, 200],
      '/quan-tri/quan-chay': [403, 403, 200, 200],
      '/quan-tri/dang-ky': [403, 403, 200, 200],
      '/quan-tri/dang-ky.csv': [403, 403, 200, 200],
      '/quan-tri/tai-khoan': [403, 403, 403, 200],
      '/quan-tri/cau-hinh': [403, 403, 403, 200],
      '/quan-tri/nhat-ky': [403, 403, 403, 200],
    };
    for (const [path, expected] of Object.entries(matrix)) {
      const got = [];
      for (const who of [member, editor, manager, admin]) {
        got.push((await who.request(path)).status);
      }
      assert.deepEqual(got, expected, `${path}\n${errors}`);
    }
  });

  await check('editorial workflow with an image upload', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    const created = await editor.post(
      '/quan-tri/bai-viet/moi',
      {
        action: 'save',
        category: 'tin-tuc',
        title: 'Bài smoke "><script>x</script>',
        summary: 'Kiểm tra',
        body: '**đậm** <script>alert(1)</script>',
        date: '2026-12-22',
      },
      { files: { upload: new File([png], 'a.png', { type: 'image/png' }) } },
    );
    assert.equal(created.status, 303, `${created.status} ${errors}`);
    const edit = created.headers.get('location').split('?')[0];
    assert.equal((await editor.post(edit, { action: 'publish' })).status, 403);
    assert.equal((await editor.post(edit, { action: 'submit' })).status, 303);
    assert.equal((await manager.post(edit, { action: 'publish' })).status, 303);
    const list = await guest.request('/tin-tuc?q=bai+smoke');
    const href = list.body_.match(/href="(\/tin-tuc\/bai-smoke[^"]*)"/)?.[1];
    assert.ok(href, 'published post is not listed');
    const page = await guest.request(href);
    assert.match(page.body_, /<strong>đậm<\/strong>/);
    // Quoted attribute values are inert, as long as no quote broke out of them.
    const markup = page.body_.replace(/="[^"]*"/g, '=""');
    assert.doesNotMatch(markup, /<script>alert|<script>x/);
    const image = page.body_.match(/src="(\/uploads\/[a-f0-9]+\.png)"/)?.[1];
    assert.ok(image, 'uploaded image missing');
    const file = await guest.request(image);
    assert.equal(file.headers.get('content-type'), 'image/png');
  });

  await check('forum pre-moderation', async () => {
    const created = await member.post('/dien-dan/tao-chu-de', {
      title: 'Chủ đề smoke',
      body: 'Xin chào',
    });
    assert.equal(created.status, 303, errors);
    const topic = created.headers.get('location').split('?')[0];
    assert.equal((await guest.request(topic)).status, 404);
    assert.match((await member.request(topic)).body_, /Đang chờ duyệt/);
    const id = topic.split('/').pop();
    const approved = await manager.post('/quan-tri/dien-dan', {
      target: 'topic',
      id,
      action: 'published',
    });
    assert.equal(approved.status, 303, errors);
    assert.equal((await guest.request(topic)).status, 200);
    const reply = await member.post(topic, { action: 'comment', body: 'Bình luận' });
    assert.equal(reply.status, 303, errors);
  });

  await check('menu, hours, settings and logo', async () => {
    const added = await manager.post('/quan-tri/quan-chay', {
      action: 'item',
      groupName: 'Món chính',
      name: 'Món smoke',
      price: '42000',
      available: 'on',
    });
    assert.equal(added.status, 303, errors);
    assert.match((await guest.request('/quan-chay')).body_, /Món smoke/);
    const hours = {};
    for (const when of ['weekday', 'weekend', 'lunar']) {
      Object.assign(hours, { [`${when}-open`]: '06:15', [`${when}-close`]: '20:45' });
    }
    const saved = await manager.post('/quan-tri/quan-chay', { action: 'hours', ...hours });
    assert.equal(saved.status, 303, errors);
    assert.match((await guest.request('/quan-chay')).body_, /06:15/);

    const site = await admin.post('/quan-tri/cau-hinh', {
      action: 'site',
      name: 'Chùa Smoke',
      tagline: 'a',
      greeting: 'b',
      responsible: 'c',
      address: 'd',
      phone: '0905121907',
      email: 'a@example.test',
    });
    assert.equal(site.status, 303, errors);
    assert.match((await guest.request('/')).body_, /Chùa Smoke/);
  });

  await check('CSV export and audit log', async () => {
    const csv = await manager.request('/quan-tri/dang-ky.csv');
    assert.match(csv.headers.get('content-type'), /text\/csv/);
    assert.match(csv.body_, /Khách Thử/);
    assert.match((await admin.request('/quan-tri/nhat-ky')).body_, /post\.publish/);
  });

  await check('admin accounts page issues a reset link', async () => {
    const page = await admin.request('/quan-tri/tai-khoan?q=member%40example.test');
    const id = page.body_.match(/name="id" value="(\d+)"/)[1];
    const issued = await admin.post('/quan-tri/tai-khoan', { id, action: 'reset' });
    assert.equal(issued.status, 200, errors);
    assert.match(issued.body_, /dat-lai-mat-khau\?token=[\w-]{43}/);
  });

  await check('logout ends the session on the server', async () => {
    const out = await editor.post('/dang-xuat', {}, { from: '/tai-khoan' });
    assert.equal(out.status, 303);
    assert.equal((await editor.request('/quan-tri')).status, 302);
  });

  await check('registration creates a member; repeated failures are rate limited', async () => {
    const visitor = client();
    const signup = await visitor.post('/dang-ky', {
      name: 'Người mới',
      email: 'moi@example.test',
      password,
      consent: 'on',
    });
    assert.equal(signup.status, 303, errors);
    assert.equal((await visitor.request('/quan-tri')).status, 403);
    const attacker = client();
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      const fields = { email: 'admin@example.test', password: 'wrong' };
      statuses.push((await attacker.post('/dang-nhap', fields)).status);
    }
    assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429]);
  });

  const unexpected = errors.split('\n').filter((line) => /error/i.test(line));
  assert.deepEqual(unexpected, [], 'server logged errors');
  console.log(`\n${steps} smoke checks passed.`);
} catch (error) {
  console.error(error.message ?? error);
  if (errors) console.error(errors.slice(-3000));
  process.exitCode = 1;
} finally {
  server.kill();
  await new Promise((done) => server.once('exit', done));
  rmSync(work, { recursive: true, force: true });
}

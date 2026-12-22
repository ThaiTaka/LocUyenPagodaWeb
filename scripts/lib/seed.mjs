import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { insert, root } from './db.mjs';

const json = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
/** Frontmatter in content/ is deliberately flat "key: value". */
export function parseMarkdown(source) {
  const [, head = '', body = ''] =
    source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/) ?? [];
  const data = Object.fromEntries(
    head.split(/\r?\n/).map((line) => {
      const at = line.indexOf(':');
      const raw = line.slice(at + 1).trim();
      const value = raw.startsWith('"')
        ? raw.slice(1, -1)
        : raw === 'true' || raw === 'false'
          ? raw === 'true'
          : Number(raw);
      return [line.slice(0, at), value];
    }),
  );
  return { data, body: body.trim() };
}

const markdownFiles = (dir) =>
  readdirSync(join(root, dir))
    .filter((name) => name.endsWith('.md'))
    .map((name) => ({
      name: name.slice(0, -3),
      ...parseMarkdown(readFileSync(join(root, dir, name), 'utf8')),
    }));

function addPost(db, row) {
  const now = Date.now();
  insert(db, 'posts', {
    status: 'published',
    date: new Date().toISOString().slice(0, 10),
    created_at: now,
    updated_at: now,
    ...row,
  });
}

const has = (db, table, where = '1', ...args) =>
  Boolean(db.prepare(`SELECT 1 FROM ${table} WHERE ${where} LIMIT 1`).get(...args));

/** Reference content every installation needs: sutras, lunar festivals, the about page. */
export function seedBase(db) {
  db.transaction(() => {
    if (!has(db, 'posts', "category = 'kinh'")) {
      for (const { name, data, body } of markdownFiles('content/kinh')) {
        addPost(db, {
          category: 'kinh',
          slug: name,
          title: data.title,
          summary: data.summary,
          body,
          sort_order: data.order,
        });
      }
    }
    if (!has(db, 'posts', "category = 'ram-le'")) {
      for (const event of json('content/ram-le.json')) {
        addPost(db, {
          category: 'ram-le',
          slug: event.id,
          title: event.name,
          summary: event.description,
          lunar_day: event.lunarDay,
          lunar_month: event.lunarMonth,
          featured: event.featured,
        });
      }
    }
    if (!has(db, 'posts', "category = 'thong-tin'")) {
      for (const { name, data, body } of markdownFiles('content/pages')) {
        addPost(db, {
          category: 'thong-tin',
          slug: name,
          title: data.title,
          summary: data.title,
          body,
        });
      }
    }
  })();
}

export const TEST_ACCOUNTS = [
  ['admin@example.test', 'Quản trị (thử)', 'admin'],
  ['manager@example.test', 'Ban quản lý (thử)', 'manager'],
  ['editor@example.test', 'Biên tập viên (thử)', 'editor'],
  ['member@example.test', 'Phật tử (thử)', 'member'],
];

/** Demonstration data, all flagged sample=1 so removeSample() can take it out again. */
export function seedSample(db, { passwordHash } = {}) {
  db.transaction(() => {
    if (passwordHash) {
      for (const [email, name, role] of TEST_ACCOUNTS) {
        if (has(db, 'users', 'email = ?', email)) continue;
        insert(db, 'users', {
          email,
          name,
          role,
          password_hash: passwordHash,
          sample: true,
          created_at: Date.now(),
        });
      }
    }

    if (!has(db, 'posts', 'sample = 1')) {
      for (const category of ['thong-bao', 'tin-tuc', 'giang-phap', 'khoa-tu', 'tu-thien']) {
        for (const { name, data, body } of markdownFiles(`content/posts/${category}`)) {
          if (has(db, 'posts', 'category = ? AND slug = ?', category, name)) continue;
          addPost(db, {
            category,
            slug: name,
            title: data.title,
            summary: data.summary,
            body,
            date: data.date,
            pinned: data.pinned ?? false,
            image: data.image ?? null,
            youtube_id: data.youtubeId ?? null,
            registration: data.registration ?? false,
            capacity: data.capacity ?? null,
            course_status: data.status ?? null,
            start_date: data.startDate ?? null,
            end_date: data.endDate ?? null,
            location: data.location ?? null,
            speaker: data.speaker ?? null,
            topic: data.topic ?? null,
            gifts: data.gifts ?? null,
            sample: true,
          });
        }
      }
    }

    if (!has(db, 'menu_items')) {
      let order = 0;
      for (const group of json('content/uyen-lac-vien/menu.json').groups) {
        for (const item of group.items) {
          insert(db, 'menu_items', {
            group_name: group.name,
            name: item.name,
            description: item.description,
            price: item.price,
            available: item.available,
            image: item.image ?? null,
            sort_order: order++,
            sample: true,
          });
        }
      }
    }

    const forum = json('content/forum.json');
    if (!has(db, 'topics', 'sample = 1')) {
      const status = (entry) => (entry.status === 'pending' ? 'pending' : 'published');
      const ids = new Map();
      const entry = (item) => ({
        author_name: item.author,
        body: item.body,
        status: status(item),
        sample: true,
        created_at: Date.parse(item.createdAt),
      });
      const addReports = (type, id, reporters) =>
        reporters.forEach((_, i) =>
          // Negative ids stand for fictitious reporters and never collide with real accounts.
          insert(db, 'reports', {
            target_type: type,
            target_id: id,
            user_id: -(i + 1),
            created_at: Date.now(),
          }),
        );
      for (const topic of forum.topics) {
        const id = insert(db, 'topics', { title: topic.title, ...entry(topic) });
        ids.set(topic.id, id);
        addReports('topic', id, topic.reporters);
      }
      for (const comment of forum.comments) {
        const id = insert(db, 'comments', {
          topic_id: ids.get(comment.topicId),
          ...entry(comment),
        });
        addReports('comment', id, comment.reporters);
      }
    }

    if (!has(db, 'submissions', 'sample = 1')) {
      for (const item of forum.submissions) {
        insert(db, 'submissions', {
          kind: item.kind,
          name: item.name,
          phone: item.phone,
          message: item.message,
          consent_at: Date.parse(item.createdAt),
          created_at: Date.parse(item.createdAt),
          sample: true,
        });
      }
    }
  })();
}

export function removeSample(db) {
  db.transaction(() => {
    db.exec(`
      DELETE FROM reports WHERE target_type = 'comment' AND target_id IN
        (SELECT id FROM comments WHERE sample = 1 OR topic_id IN (SELECT id FROM topics WHERE sample = 1));
      DELETE FROM reports WHERE target_type = 'topic' AND target_id IN
        (SELECT id FROM topics WHERE sample = 1);
      DELETE FROM comments WHERE sample = 1;
      DELETE FROM topics WHERE sample = 1;
      DELETE FROM submissions WHERE sample = 1;
      DELETE FROM menu_items WHERE sample = 1;
      DELETE FROM posts WHERE sample = 1;
      DELETE FROM users WHERE sample = 1;
    `);
  })();
}

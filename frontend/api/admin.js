/*
 * /api/admin/* — everything the admin reads and changes.
 *
 * Every call is checked first (api/_auth.js): a valid Neon Auth token for a
 * user listed in admins, otherwise 401/403. Changes that touch more than one
 * row (publish, undo, reorder, delete) are single Postgres functions from
 * db/migrations/002_functions.sql, so each one is one transaction.
 */
import { AuthError, requireAdmin } from './_auth.js';
import { DbUnavailable, query } from './_db.js';
import { readJson, sendJson, subPath } from './_http.js';

const COLLECTIONS = ['profile', 'about', 'projects', 'experience', 'education', 'services', 'skills'];
const MAX_BODY = 250_000;
const MAX_UPLOAD_BODY = 1_500_000; // a ≤ 1 MB picture, base64-encoded
const MAX_PICTURE = 1_000_000;
// The first bytes of each picture type we accept, so a renamed file can't slip through.
const SIGNATURES = {
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
};
const STATUSES = ['new', 'reviewing', 'qualified', 'contacted', 'proposal', 'won', 'lost'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class BadRequest extends Error {}
const ms = (t) => (t ? new Date(t).getTime() : null);
const id = (v) => {
  if (typeof v !== 'string' || !UUID.test(v)) throw new BadRequest('Not found');
  return v;
};
const object = (v) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new BadRequest('Draft must be an object');
  return v;
};
const titleOf = (r) => {
  const d = r.draft || r.data || {};
  return d.title || d.name || d.degree || r.collection;
};
const summary = (r) => ({ _id: r.id, collection: r.collection, title: titleOf(r), updatedAt: ms(r.updated_at) });

const READS = {
  async me(_, user) {
    return { email: user.email };
  },

  async overview() {
    const all = await query('select id, collection, data, draft, updated_at from content order by updated_at desc');
    const [{ unread }] = await query('select count(*)::int as unread from messages where not archived and not read');
    const count = (pred) => Object.fromEntries(COLLECTIONS.map((c) => [c, all.filter((r) => r.collection === c && pred(r)).length]));
    return {
      counts: count(() => true),
      live: count((r) => r.data !== null),
      // Drafts are unpublished edits to something on the site; hidden items are kept but not shown.
      drafts: all.filter((r) => r.draft !== null && r.data !== null).map(summary),
      hidden: all.filter((r) => r.data === null).map(summary),
      unread,
      recent: all.slice(0, 6).map(summary),
    };
  },

  async content(q) {
    const collection = q.get('collection');
    if (!COLLECTIONS.includes(collection)) throw new BadRequest('Unknown collection');
    const rows = await query('select id, slug, position, data, draft, updated_at, published_at from content where collection = $1 order by position, id', [collection]);
    return rows.map((r) => ({
      _id: r.id, slug: r.slug, position: r.position, data: r.data, draft: r.draft,
      updatedAt: ms(r.updated_at), publishedAt: ms(r.published_at),
      state: r.data === null ? 'unpublished' : r.draft !== null ? 'changes' : 'live',
    }));
  },

  async versions(q) {
    const rows = await query('select id, at, data from history where content_id = $1 order by at desc limit 20', [id(q.get('id'))]);
    return rows.map((h) => ({ _id: h.id, at: ms(h.at), data: h.data }));
  },

  async messages(q) {
    const archived = q.get('archived') === 'true';
    let rows;
    try {
      rows = await query(
        `select m.id, m.name, m.email, m.subject, m.message, m.created_at, m.read, m.archived,
                m.type, m.budget, m.timeline, m.status, m.notes, m.status_at,
                coalesce((select json_agg(json_build_object('status', e.status, 'at', e.at) order by e.at)
                          from message_events e where e.message_id = m.id), '[]') as events
         from messages m where m.archived = $1 order by m.created_at desc limit 200`,
        [archived],
      );
    } catch (err) {
      // Database not migrated to 006 yet (for example a preview): the plain inbox still works.
      if (err?.code !== '42703' && err?.code !== '42P01') throw err;
      rows = await query(
        'select id, name, email, subject, message, created_at, read, archived from messages where archived = $1 order by created_at desc limit 200',
        [archived],
      );
    }
    return rows.map(({ id: _id, created_at, status_at, events, ...m }) => ({
      _id, ...m, createdAt: ms(created_at),
      ...(m.status ? { statusAt: ms(status_at), events: (events || []).map((e) => ({ status: e.status, at: ms(e.at) })) } : {}),
    }));
  },

  async errors() {
    const rows = await query('select id, message, "where", stack, at from client_errors order by at desc limit 100');
    return rows.map(({ id: _id, at, ...e }) => ({ _id, ...e, at: ms(at) }));
  },
};

const WRITES = {
  'save-draft': (b) => query('select save_draft($1, $2::jsonb)', [id(b.id), JSON.stringify(object(b.draft))]),
  publish: async (b) => (await query('select publish($1) as r', [id(b.id)]))[0].r,
  discard: (b) => query('select discard_draft($1)', [id(b.id)]),
  unpublish: (b) => query('select unpublish($1)', [id(b.id)]),
  create: async (b) => {
    if (!COLLECTIONS.includes(b.collection)) throw new BadRequest('Unknown collection');
    return (await query('select create_item($1, $2::jsonb) as id', [b.collection, JSON.stringify(object(b.draft))]))[0].id;
  },
  remove: (b) => query('select remove_item($1)', [id(b.id)]),
  move: (b) => query('select move_item($1, $2)', [id(b.id), Number(b.dir) < 0 ? -1 : 1]),
  restore: (b) => query('select restore_version($1)', [id(b.historyId)]),
  'message-update': (b) => {
    const read = typeof b.read === 'boolean' ? b.read : null;
    const archived = typeof b.archived === 'boolean' ? b.archived : null;
    return query('update messages set read = coalesce($2, read), archived = coalesce($3, archived) where id = $1', [id(b.id), read, archived]);
  },
  'message-status': async (b) => {
    if (!STATUSES.includes(b.status)) throw new BadRequest('Unknown status');
    // Change the status and record it in one statement; nothing is recorded when it is unchanged.
    await query(
      `with u as (update messages set status = $2, status_at = now() where id = $1 and status <> $2 returning id)
       insert into message_events (message_id, status) select id, $2 from u`,
      [id(b.id), b.status],
    );
    return null;
  },
  'message-notes': (b) => {
    if (typeof b.notes !== 'string' || b.notes.length > 5000) throw new BadRequest('Notes can be up to 5,000 characters.');
    return query('update messages set notes = $2 where id = $1', [id(b.id), b.notes]);
  },
  'message-remove': (b) => query('delete from messages where id = $1', [id(b.id)]),
  'errors-clear': () => query('delete from client_errors'),
  'upload-image': async (b) => {
    const type = b.contentType;
    if (!Object.hasOwn(SIGNATURES, type) || typeof b.data !== 'string') throw new BadRequest('Use a WebP, JPEG or PNG picture.');
    const bytes = Buffer.from(b.data, 'base64');
    if (!bytes.length || bytes.length > MAX_PICTURE) throw new BadRequest('That picture is too large (1 MB at most).');
    if (!SIGNATURES[type](bytes)) throw new BadRequest('That file isn’t the kind of picture it says it is.');
    const size = (n) => (Number.isInteger(n) && n > 0 && n <= 4000 ? n : null);
    const [row] = await query(
      "insert into media (content_type, bytes, width, height) values ($1, decode($2, 'base64'), $3, $4) returning id",
      [type, bytes.toString('base64'), size(b.width), size(b.height)],
    );
    return { url: `/api/media/${row.id}` };
  },
};

export default async function handler(req, res) {
  const route = subPath(req, '/api/admin');
  const isRead = Object.hasOwn(READS, route);
  const isWrite = Object.hasOwn(WRITES, route);
  try {
    // Check who's calling before saying anything else, even "not found".
    const user = await requireAdmin(req);
    if (!isRead && !isWrite) return sendJson(res, 404, { error: 'not_found' });
    const method = isRead ? 'GET' : 'POST';
    if (req.method !== method) {
      res.setHeader('Allow', method);
      return sendJson(res, 405, { error: 'method_not_allowed' });
    }
    if (isRead) {
      const q = new URL(req.url || '/', 'http://local').searchParams;
      return sendJson(res, 200, await READS[route](q, user));
    }
    let body;
    try {
      body = await readJson(req, route === 'upload-image' ? MAX_UPLOAD_BODY : MAX_BODY);
    } catch {
      return sendJson(res, 400, { error: 'Draft is too large or not valid JSON' });
    }
    const result = await WRITES[route](body ?? {});
    return sendJson(res, 200, Array.isArray(result) ? { ok: true } : result ?? { ok: true });
  } catch (err) {
    if (err instanceof AuthError) return sendJson(res, err.status, { error: err.message });
    if (err instanceof BadRequest) return sendJson(res, 400, { error: err.message });
    // Messages raised by our own Postgres functions are written for the admin.
    if (err?.code === 'P0001') return sendJson(res, 400, { error: err.message });
    if (err instanceof DbUnavailable) return sendJson(res, 503, { error: 'database_not_configured' });
    console.error('[admin]', route, err?.message || err);
    return sendJson(res, 500, { error: 'Something went wrong. Try again.' });
  }
}

import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const COLLECTIONS = ['profile', 'about', 'projects', 'experience', 'education', 'services', 'skills'];

export default defineSchema({
  // One row per item. `data` is what the site shows; `draft` holds unpublished edits.
  content: defineTable({
    collection: v.string(),
    slug: v.string(),
    position: v.number(),
    data: v.union(v.any(), v.null()),
    draft: v.union(v.any(), v.null()),
    updatedAt: v.number(),
    publishedAt: v.union(v.number(), v.null()),
  })
    .index('by_collection', ['collection', 'position'])
    .index('by_slug', ['collection', 'slug']),

  // Every published version, for undo.
  history: defineTable({
    contentId: v.id('content'),
    collection: v.string(),
    slug: v.string(),
    data: v.any(),
    at: v.number(),
  }).index('by_content', ['contentId', 'at']),

  messages: defineTable({
    name: v.string(),
    email: v.string(),
    subject: v.string(),
    message: v.string(),
    createdAt: v.number(),
    read: v.boolean(),
    archived: v.boolean(),
  }).index('by_inbox', ['archived', 'createdAt']),

  sessions: defineTable({ tokenHash: v.string(), expiresAt: v.number() }).index('by_token', ['tokenHash']),
  loginAttempts: defineTable({ at: v.number(), ok: v.boolean() }).index('by_at', ['at']),
  // Contact-form rate limit for /api/contact: one row per request, keyed by a hash of the IP.
  rateHits: defineTable({ key: v.string(), at: v.number() }).index('by_key', ['key', 'at']),
  // Client errors reported by /api/report (error boundary and window.onerror).
  clientErrors: defineTable({ message: v.string(), where: v.string(), stack: v.string(), at: v.number() }).index('by_at', ['at']),
  // One-time content updates that ship with the code (see convex/migrations.js).
  migrations: defineTable({ name: v.string(), at: v.number() }).index('by_name', ['name']),
});

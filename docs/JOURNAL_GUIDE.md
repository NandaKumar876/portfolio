# Between Commits.

Journal lives inside the portfolio. Open `/blog` or press **G** then **J**. Search with **Ctrl K** or **⌘ K**. The public feed is at `/blog/rss.xml`. The footer is shared and has no navigation list.

## Set up a development workspace

Use Node.js 24 and npm. Copy the required settings from `.env.example` into an untracked `.env.local` if you don't already have one. Keep your existing mail and GitHub settings. Never copy production credentials into test fixtures.

| Variable | Purpose |
| --- | --- |
| `REDIS_URL` | Persistent Redis with Lua, MSET, MGET, hashes, counters, expiry and HyperLogLog. Use an isolated local instance for development. |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Existing portfolio administrator credentials. Use a strong unique password. |
| `ADMIN_SESSION_SECRET` | A long random server secret shared by login, proxy and server verification. Changing it invalidates sessions and changes analytics deduplication. |

There are no new secrets. Missing authentication settings disable login. Without Redis the dashboard cannot save Journal changes. Public pages show an unavailable state or omit optional lists.

For a new local instance with Docker, run this once, then set the local Redis URL to `redis://127.0.0.1:6379`.

```sh
docker run --name nanda-journal-dev -p 127.0.0.1:6379:6379 -v nanda-journal-dev:/data -d redis:7-alpine redis-server --appendonly yes --maxmemory-policy noeviction
npm ci
npm run dev
```

Visit [the local dashboard](http://localhost:4000/dashboard-nanda7). Sign in and select **Journal**. Verify that the URL in your local configuration points at development Redis before using **Add sample drafts**. This development-only action adds up to six editable outlines and skips existing slugs. **Preview collection** shows working copies in a signed-in development session. The outlines include writing prompts. Replace them with verified personal details before publishing. The public homepage, feed, search and sitemap continue to show only released work.

## Write your first article

1. Choose **Articles → New article**. Enter a title, short description and category. The title generates an editable lowercase URL slug. Keep the slug stable after release because changing it changes the public URL.
2. Write in the article area. Use the toolbar or type `/` at the start of an empty paragraph. Use H2 for sections, H3 and H4 for subsections. Three or more headings produce a contents list. Use **Code block** and enter a language such as `typescript`. Plain text is the fallback. For **Video**, enter a YouTube video ID or a numeric Vimeo ID.
3. Use **Image / gallery** to select one or more photographs. You can paste or drop image files, or open **Library** and select existing uploads in order. Enter alt text and optional captions. Click an image to adjust its width, alignment, caption or alt text. Set the landscape cover and its alternative text separately. The social image overrides the automatic Cormorant title card.
4. Enter optional subtitle, tags separated by commas, SEO title and description. Select any related projects by title. After release, each corresponding Work page displays **Behind the Build** and the story links back to the project.
5. Choose **Save draft** or press **Ctrl S** or **⌘ S**. Autosave waits 2.5 seconds after edits. Check for **Saved** before leaving. Reading time uses 220 words per minute, rounded up. **Desktop preview** and **Mobile preview** save a working copy and render a signed-in preview, without incrementing reading metrics.
6. Select **Featured article** if desired. Click **Publish article** to make the working copy public. Without a featured story the most recent matching release leads the collection. The homepage shows the latest three releases by publication date.

## Edit, schedule and recover

- Search and sort **Articles** by recent edits, title or views. Filter by state. Editing a published story updates a separate working draft. Press **Publish article** to replace the release. For a new story, leave the date blank to publish now.
- Set a future date and time in the browser's local timezone and click **Schedule**. The server compares UTC times on each request. No cron job is required. A scheduled snapshot remains separate from subsequent drafts. An existing release stays online until the chosen time. Use **Cancel schedule** to keep that release. To publish a scheduled draft immediately, first clear its future date.
- **Unpublish** hides the release and cancels scheduling. **Archive** hides the article but keeps the draft. **Restore draft** returns it to editing. **Duplicate** starts a separate draft. **Delete** requires confirmation and removes the article and retained versions.
- In the editor, **Restore a previous version as draft** loads a saved checkpoint. Up to eight earlier checkpoints are kept. Review and explicitly publish to change the public story.
- A conflict means the library changed in another tab or session. Copy your unsaved text before reloading. Reopen the newer article and apply your changes. The version check covers the whole Journal, including uploads and category changes.
- **Categories** accepts one name per line. Use distinct URL-friendly names. To rename an in-use category, add the new name, reassign the stories and release any public updates before removing the old name.

## Manage Moments and media

Open **Moments**, upload a real photograph or select one from the library, then enter alternative text and capture date. Add a title, caption, location, short story and related article if useful. Check **Published** and choose **Save photograph**. Edit the item and clear **Published** to hide it. **Remove** deletes the Moment entry. Journal shows a Moments preview only when a photograph is public. At `/blog/moments`, filter by year and open a photograph to use arrow keys, swipe or Escape.

JPEG, PNG, AVIF and WebP uploads are limited to 4,000,000 bytes and 32 megapixels each. Sharp decodes, rotates, resizes to fit 2200 pixels and stores compressed WebP without original metadata. Keep originals elsewhere. **Media** can permanently remove unused uploads. Drafts, retained versions, releases, schedules and Moments block removal while they reference an image. Previously published files can remain in browser, image optimizer or third-party caches.

## Analytics

**Analytics** lists views, estimated distinct readers per article, end-of-article events, popular categories and daily totals in UTC. Reload the dashboard to refresh. The browser stores a random local identifier. Redis uses an article-specific keyed digest with HyperLogLog and short-lived rate limits. Refreshes add views. Separate browsers and cleared storage can increase reader estimates. Reaching the end after eight seconds is a completion estimate. No visitor names or raw IP addresses appear in reports. A category total includes all views for each assigned article and can overlap other totals.

## Storage, migration and deployment

The existing portfolio stores uploaded documents in Redis. Journal uses separate binary keys for images and separate revision documents. All new keys use the `portfolio:{journal-v1}:` prefix. The first write initializes the index and release summaries atomically. No SQL migrations, flushes, production seed steps or new services are needed. Published summaries refresh on every successful commit. Full-text searches read matching candidates in batches. This design targets a personal collection. Article requests are capped at 350 KB and the serialized editorial index at 4 MB.

Before deploying, verify persistence, no eviction, available memory for images, backups and restore procedures on the existing Redis plan. Do not use an evicting cache as the sole copy. Keep the existing portfolio and Journal keys together in consistent backups. Review capacity before large photo imports. The local test double does not establish production durability.

```sh
npm run lint
npm run typecheck
node --test tests/journal.test.mjs
npm run build
npm start
```

The repository's lint and typecheck scripts both run Next type generation and TypeScript. Production and development use port 4000, so stop one before starting the other. For a release, review the commits, configure the same four variables in the existing Vercel environment, verify a preview with isolated storage, then use the existing approved deployment workflow. Check the canonical host `https://www.nandakumar.dev`, login, private media, release visibility, feed and sitemap. Publishing subsequent articles requires no redeployment. To roll back the code, restore the previous deployment and leave the additive Redis keys intact.

## Dependency changes

- `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-image` and `@tiptap/extension-table` support structured editing in the dashboard.
- `highlight.js` highlights code on the server. `sharp` processes uploads.
- `@fontsource/cormorant-garamond` bundles the existing serif for generated social images.

## File inventory

### Created

- `app/api/admin/journal/route.ts`
- `app/api/journal/media/[id]/route.ts`
- `app/api/journal/route.ts`
- `app/blog/[slug]/card/route.tsx`
- `app/blog/[slug]/page.tsx`
- `app/blog/error.tsx`
- `app/blog/journal.css`
- `app/blog/layout.tsx`
- `app/blog/moments/page.tsx`
- `app/blog/page.tsx`
- `app/blog/rss.xml/route.ts`
- `app/dashboard-nanda7/preview/[key]/page.tsx`
- `app/sitemap.ts`
- `components/JournalActions.tsx`
- `components/JournalAdmin.tsx`
- `components/JournalArticle.tsx`
- `components/JournalComposer.tsx`
- `components/JournalEditor.tsx`
- `components/JournalGallery.tsx`
- `components/JournalLoading.tsx`
- `components/JournalRows.tsx`
- `components/journal-admin.css`
- `data/journal-samples.ts`
- `lib/journal-preview.ts`
- `lib/journal-store.ts`
- `lib/journal-write.ts`
- `lib/journal.ts`
- `tests/journal.test.mjs`
- `docs/JOURNAL_GUIDE.md`

### Modified

- `.env.example`
- `app/api/admin/login/route.ts`
- `app/dashboard-nanda7/page.tsx`
- `app/globals.css`
- `app/layout.tsx`
- `app/page.tsx`
- `app/work/[slug]/page.tsx`
- `components/AdminDashboard.tsx`
- `components/CommandPalette.tsx`
- `components/KeyboardShortcuts.tsx`
- `components/Nav.tsx`
- `lib/admin-auth.ts`
- `package-lock.json`
- `package.json`
- `proxy.ts`

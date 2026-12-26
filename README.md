# msaimanish.tech

The portfolio and blog of Sai Manish Reddy M, as a 3D world to move through. Live at [www.msaimanish.tech](https://www.msaimanish.tech). The previous site is kept whole in [`classic/`](classic).

    npm install
    npm run dev      # http://localhost:5199
    npm run build    # static site in dist/
    npm test         # builds, then tests the build; needs Chrome installed

Pushing to `main` publishes the site through Vercel, which reads `vercel.json`.

**Getting around:** click a portal, scroll or swipe through a world, keep scrolling to fly out of it. Arrow keys and Space move, Esc goes home, M toggles the music, and / (or Cmd+K) searches posts, projects and pages. Click or drag the objects: they all respond. Press Tab once for "Text view", which has every word without the 3D.

| To change | Edit |
| --- | --- |
| Words about projects, skills, milestones | `src/content/portfolio.ts` |
| Other wording, and what each stop shows | `src/content/panels.ts` |
| Blog posts | `src/content/posts/*.md` |
| The opening line | `index.html` |
| A world's look | `src/worlds/<name>.ts` |
| Portal colours and names | `src/worlds/map.ts` (a new name may need letters added to `src/content/letters.json`) |
| Which projects are frozen in the lake | `this.frozen` in `src/worlds/cortex.ts` |
| Music: chords, melody, each world's mix | top of `src/audio/score.ts` |
| Title, description and picture of shared links | `index.html` and `public/og.jpg` |

**A new post** is a `.md` file in `src/content/posts/` that starts with `title`, `date`, `summary` and `tags`, like the others there. The file name becomes its address, `/blog/<name>`. The build gives each post its own page for search engines and shared links, and writes the sitemap (`vite.config.ts`).

Contact's sky follows the time in Hyderabad. Add `?hour=21` before the `#` to preview another hour.

**The previous site** is served at `/classic`, for anyone who picks "Skip 3D" and for browsers that can't draw this one. It also runs on its own: `cd classic`, `npm install`, `npm run dev`. `npm ci --prefix classic` then `npm run build:all` builds both sites, as Vercel does. After changing its chat or a post, run `npm run chat`; the chat needs `NVIDIA_API_KEY` and `NVIDIA_MODEL` on the server.

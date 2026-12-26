# Inside the Cortex

The 3D site at msaimanish.tech. It began as a playground beside the previous site, which now lives in `classic/`.

**Why.** The portfolio should be a place people remember. Same words, new way to move through them.

**Approaches considered**
- *Hub with live portals* (picked): easy to find things, and the portals do the navigating.
- *One continuous descent*: most cinematic, but visitors can't jump around.
- *Free-roam flight*: most playful, but slow for a recruiter and awkward on a phone.

**What it is**
- The particle brain and its candlestick ring are the hub. Six portals orbit it.
- A portal is a real window: the other world is rendered through it from the visitor's viewpoint, so flying through has no cut.
- Scroll, arrow keys or swipe moves between stops. Pushing past the last stop flies on to the next world.
- There is no nav bar: portals, scrolling and links do the navigating. The top holds the name of the current page (opens the page list), search, and Resume (on Google Drive). A link or shortcut to a far world opens a portal in front of the visitor.
- The six hub portals share one slow, even orbit. It rests under the pointer.

| World | Made from | Holds |
| --- | --- | --- |
| Cortex | brain, candles, 3D name, over a frozen lake with projects caught in ice | hero |
| Work | the ten project miniatures over dark water | projects |
| About | a terrain drawn in strands | about, experience, open source, education |
| Toolkit | a constellation of skills | toolkit |
| Milestones | a canyon of giant candlesticks | awards |
| Blog | warm paper drifting through a night study | posts, readable in place |
| Contact | the paper plane, under Hyderabad's sky at the current hour | email, and an object for each platform (`objects/platforms.ts`) that opens it |

**Sound.** Original cinematic electronic score synthesised live with Web Audio. One clock, one key, a different arrangement per world. The visuals read the same clock.

**Light.** One visible source per world (a sun, a moon, or the brain itself), one key light on the object being read (`engine/rig.ts`), softboxes for reflections (`objects/studio.ts`), and a faint glow. No light shafts, lens flare or live shadows: they cost half the frame and buried the content.

**Opening.** A first visit to Home starts outside, on a dark shore, in front of one doorway (`worlds/threshold.ts`). "Step inside." and two buttons are all there is to read, and only opacity and transforms move there, so it stays smooth while the site is being built behind it (the home page does the introducing). Only the doorway is built before the buttons appear; the world behind it comes into view a moment later, and the other pages are built one at a time after that. Portals never wait for them: each opens on arrival with a small picture of its place (`content/windows`, retaken with `npm run windows` after a world changes its looks), and the live view comes through the glass when it is ready. Anyone who asks for a page early is taken there as soon as it is ready. Enter, a scroll, a swipe, a key or a click on the doorway flies through it, and all of them run the same `enter` step in `main.ts`. Links to other worlds put that world in the doorway instead.

**Speed.** Budget: under 10 ms a frame at 1440x900 on a base M1. Packed-float targets, a small glow chain (`engine/post.ts`), all portal views redrawn every frame at the size they appear (fewer per frame on phones, or if the machine can't keep up; a view stays fixed to its frame between drawings), no CSS blur over the canvas. Each world's resolution is measured once while loading, so a heavy one never softens the rest.

**Sharpness.** The page is drawn at the screen's own pixel density; only the scene behind it may be drawn smaller, and it is then enlarged along smooth curves (`enlarge` in `engine/post.ts`). Phones and tablets get a pixel budget by screen size (`finest`) and never go below `coarsest`. When frames are slow, `adapt` tries fewer live portals, then a smaller picture, and undoes whatever didn't help: a battery saver holds a phone to 30 frames a second, and no amount of blur changes that.

**The frozen lake.** Home stands on black ice (`objects/frost.ts`): mountains, crystals lit from their roots, snow, northern lights that stand behind the peaks and dim behind the greeting, and a true reflection. Cracks and frost are drawn once into a texture while loading, so the ice costs a few lookups. A shock to the brain runs out through the cracks in red. Three blocks of ice each hold a project; a click shatters one and flies to it in Work, and it freezes over again. They slide: a hand throws them, they knock into each other and the crystals (`lake.rocks`), a shock to the brain nudges them, and six seconds after the last touch they drift home. A finger only pushes them sideways, because up and down is scrolling. The number beside each (`ui/gauges.ts`) is a result its project recorded, and its speed while it slides. The far block is ECHOES, still in development, so it never breaks open.

**Type.** Google Sans Flex in its rounded cut for names and headlines, Google Sans for everything read at length, Google Sans Code for code. The rounded cut is made from the full font by `python3 tools/letters.py`, which also bakes the solid letters from it, so the name in 3D and the headlines are the same face.

**Moving.** Nothing takes much over a second, and nothing has to finish before the next move (`Engine.free`): a page answers scrolling and shows its words while the arrival is still settling. The way to a portal follows the portal itself, so it grows where it shows and only comes to the middle as it fills the view (`approach`). Scrolling back from the first stop is the same trip in reverse, out through that page's own portal (`pull`, `rise`). One swipe is one stop, counted from where the finger came down.

**Portal names.** Solid letters around each rim (`objects/word.ts`), over the far portals and under the near ones, with nothing painted behind them. The real buttons sit on top, invisible until focused, for hands, keys and screen readers.

**Touch.** Everything on show responds. A finger turns the portals, evened out and at the speed of the hand; the view leans after a mouse but never after a finger. The brain follows the original site: point to stir it, drag to turn it, click to send a red shock through it while the stock races. The portrait's beads part, scatter and heal. Each model has its own trick (`since` in `objects/miniatures.ts`). Scenery shares one pointer ray and one tap ring (`REACH` in `engine/shared.ts`). Hidden things can't be hit.

**The line under the name** (`ui/slogan.ts`) moves as on the classic site: it condenses in on arrival, and its letters swell and lift near the pointer, or under a finger. Same numbers, scaled to this type size.

**Hidden details.** Small true things, kept in `content/finds.ts`: a second tap on the object at a stop, all six letters of the name, every crystal, the clock, the far block. Nothing announces them. Each comes from the site's pages or the classic chat's notes; leave one out rather than guess. What a visitor has found stays in their own browser.

**Finding things.** Search (`ui/finder.ts`) opens like a portal out of its button, closes back into it, and covers pages, posts and every stop. Each page is a round window onto its world (`Engine.portrait`), and the windows that hold a match light up while typing. Results that stay slide to their new place, and one light glides to the chosen one. The scene rests meanwhile, as one still picture softened behind the words. Back closes it. Visited pages and read posts are remembered in the visitor's own browser. An open post has its own address, `#/notes/<slug>/read`.

**One thing at a time.** Objects arrive as you reach them, so nothing sits behind the words.

**Rules**
- Copy is carried over word for word. Interface labels are the only new text.
- Works by keyboard, touch and with reduced motion. A plain text view holds everything.
- Nothing here writes to the blog repo.
- Nothing loads from other servers. The letters used in 3D (the name and the seven page titles) are baked into `content/letters.json`, because three's font loader fetches a script from a CDN.

**Addresses**
- Every page has a plain one (`/work`, `/about`, `/blog`, `/blog/<post>`), kept in `content/address.ts`. The stop follows a `#`: `/work#nexcord`. Old `/#/work/nexcord` links are turned into the new form.
- The build writes a page for each, with its own title, description and words taken from `content/panels.ts`, so search engines and browsers without JavaScript get them too.
- The opening is for a first visit to Home. A link to a page opens that page, and the sound choice is remembered in the browser. To see the opening again, use a private window.
- Results quoted beside a project (`proof` in `content/portfolio.ts`) come from that project's own repository. Leave it out rather than guess.

**Without 3D**
- "Skip 3D" is on the opening and on every page: the one solid button of the bar, or in the free bottom corner on phones. It opens the classic site at `/classic`, on the matching page. "3D site" leads back.
- The classic site opens by itself where 3D can't: no WebGL 2, drawing by the processor alone, files that don't arrive, a failed start, or nothing after twenty seconds. Without JavaScript there is a link to it and the posts can still be read. The check is a small plain script at the top of `index.html`, so it works even when nothing else does. Search engines are never redirected.
- `tools/classic.mjs` builds `classic/` as plain files into `dist/classic`. Its chat runs as the one server function, `api/chat.mjs`, packed by `npm run chat` from `classic/app/api/chat/route.ts`; a test fails if it is out of date.
- Seen through its portal, a world must have something in it from every side of the ring. Toolkit gathers its clusters behind the glass and spreads them on arrival.

# andre-nieuwenhuis.github.io

My engineering portfolio: projects, certifications and an interactive 3D model of the rocket.

Live site: https://andre-nieuwenhuis.github.io

This README has three parts:

- **Part A · The website.** How to change your details, add projects to each year, certifications and images.
- **Part B · The 3D rocket viewer.** How to put your real CAD and numbers into it.
- **Part C · Publishing and files.** How to upload changes to GitHub, and what every file is.

You only ever need to edit **content files**, never the code.

---

# Part A · The website

The site is organised by **university year**: Foundation year, then Years 1 to 4. Each year has its own page, projects and (optionally) flight plan. The home page always spotlights your **current** year, and the **Years** page shows the whole journey.

## A1. Where everything lives

| To change… | Edit this file |
|---|---|
| Your name, email, LinkedIn, GitHub, CV link | `content/site.js` (top) |
| Home page intro text and tags | `content/site.js` → `hero` |
| Home page background video | `content/site.js` → `hero.video`, `hero.videoSmall`, `hero.poster` (files in `assets/video/`) |
| Home page scroll story (the rocket coming apart) and its chapters | `content/site.js` → `story` (frames in `assets/img/exploded/`) |
| Heading and line above the flight-profile graph | `content/site.js` → `profile` |
| Home page flight-profile graph (and any extra readout numbers) | The current year's file → `home` (Foundation: `content/years/foundation.js`) |
| Intros for the Years and Projects pages | `content/site.js` → `yearsIntro`, `projectsIntro` |
| About text, achievements | `content/site.js` → `about` |
| Certifications and education | `content/site.js` → `certifications`, `education` |
| **A year's settings, flight plan and projects** | **`content/years/<year>.js`**: `foundation.js`, `year-1.js` … `year-4.js` |
| Colours and fonts | `assets/css/site.css` (tokens at the very top) |
| The CV | Replace `assets/cv.pdf`, keeping the same name |

Each value appears **once**. For example, a project's status updates its card, badge, facts box, flight plan, year page, filters and search all at once.

### Editing rules (the only three)
1. Change the text **between the quotes**. Keep the quotes and the comma at the end of the line.
2. If your text contains a `"` character, write it as `\"`, or use `'` instead.
3. Text can include simple HTML, e.g. `<a href="https://…">a link</a>` or `<b>bold</b>`.

If a page goes blank after an edit, you have almost certainly broken one of these rules (usually a missing comma or quote). Press **F12** → **Console** and it will name the file and line.

## A2. Years and adding projects

Every year is **one file** in `content/years/`, with its settings at the top and its projects underneath:

```js
YEAR({
  id: "year-1",                 // web address: #/years/year-1
  label: "Year 1",
  short: "Year 1",              // used in the timeline and filters
  dates: "2027 – 28",
  show: true,                   // true = on the site, false = hidden
  status: "upcoming",           // "current" | "complete" | "upcoming"
  intro: "",                    // a sentence or two about the year
  upcoming: "I haven't started Year 1 yet. It begins in September 2027.",
  plan: null,                   // optional "how the projects fit together" flight plan
  home: null,                   // optional home-page readout numbers and graph (see below)
  projects: [
    // your projects go here
  ],
});
```

### Show or hide a year
- `show: true`: the year appears in the timeline, the Years page, the menu and search. Until it has projects, its page shows your `upcoming` message ("I haven't started Year 1 yet…").
- `show: false`: the year disappears completely, including its projects and any links to it.

**Preview hidden years:** add `?preview` to the address, e.g. `https://andre-nieuwenhuis.github.io/?preview`. Hidden years then show with a "Hidden" tag, so you can build a year privately and switch it to `show: true` when it's ready. Visitors never see them.

### Start a new year (each September)
1. In last year's file, set `status: "complete"`.
2. In the new year's file, set `status: "current"` and write an `intro`.

The home page, "Now" readout, timeline highlight and About page then move to the new year automatically.

### Add a project to a year
1. Open that year's file, e.g. `content/years/year-1.js`.
2. Scroll to the **TEMPLATE** at the bottom. Copy everything between the two ✂ lines.
3. Paste it inside `projects: [` … `],` (after the last project, if there are any).
4. Fill it in. Only `id`, `title` and `status` are required; delete any line you don't need.
5. Make an image folder `assets/img/<id>/` if it will have pictures.

That's it. The project appears on its year page, in the Projects page (grouped under its year, with year filters once two years have projects), in search and in "More projects". Projects show in the order they're listed. Set `featured: true` on one to give it the big card at the top of its year.

Project fields:

| Field | What it does |
|---|---|
| `id` | Web address `#/projects/<id>`. Lowercase-with-dashes, unique across all years, and don't change it once shared |
| `title`, `summary`, `tools` | Card and page heading |
| `status` | `"planned"`, `"in-progress"` or `"complete"` |
| `featured` | `true` = big card at the top of its year |
| `github`, `links` | Buttons on the project page |
| `cover`, `hero`, `gallery` | Images (see A3) |
| `facts` | `[["Label", "Value"], …]`. The Status row is added for you |
| `overview`, `decisions`, `problems`, `learned` | Text, or a list of paragraphs |
| `goals`, `stages`, `stagesDone` | Requirements list, progress steps, and how many steps are finished |
| `results` | `[{ measure, target, achieved }]`. Leave `achieved: ""` until you have it |
| `viewer` | `true` shows the 3D rocket viewer, or give a path to another viewer folder (e.g. `"projects/tvc-viewer/"`) |

### Home page numbers and graph (per year)
The **flight-profile graph** on the home page belongs to the Foundation year. It's in `content/years/foundation.js` under `home`, alongside an optional list of extra readout numbers (currently empty):

```js
home: {
  stats: [],                                      // e.g. [{ label: "Target apogee", value: "500 m" }]
  graph: {
    max: 500,                                     // top of the graph's altitude scale, in metres
    apogee: "Apogee · 500 m",                     // label on the highest point
    events: ["Ignition", "Burnout", "Parachute", "Landing"],
  },
},
```

The graph only appears while that year is the **current** (featured) one. When Year 1 becomes current, it leaves the home page automatically. If Year 1 has `home: null`, the intro text simply widens to fill the space.

- To change the graph, edit the values above. For example, `max: 450`, `apogee: "Apogee · 450 m"`.
- To remove just the graph, delete the `graph: { … },` block.
- To add an extra readout number, put it in `stats`, e.g. `stats: [{ label: "Target apogee", value: "500 m" }]`.
- To give a later year its own numbers or graph, copy the whole `home: { … }` block into that year's file.

**"Now", Projects and Certifications are counted for you.**
- **Projects** counts every project in every visible year, and the "in progress" figure under it covers all those years too.
- **Certifications** counts every certification in `content/site.js`, except ones tagged to a hidden year.

Hidden years and their projects are never counted.

### Give a year a flight plan
The Foundation year's "How the projects fit together" diagram is its `plan`. To give another year one, copy the `plan: { … }` block from `foundation.js` and change the steps. Each step lists project ids from that year. Use `plan: null` for none.

### Link a certification to a year
Each certification in `content/site.js` has `year: "foundation"`. Use `"year-1"` and so on for later ones.
- The Certifications page groups them by year once there's more than one, and each year page lists its own.
- A certification tagged to a hidden year stays hidden and isn't counted.

### Add a year beyond Year 4 (e.g. placement or masters)
1. Copy `content/years/year-4.js` to, say, `content/years/placement.js`, and change its `id`, `label` and `dates`.
2. In `index.html`, copy the `year-4.js` script line and point it at the new file. The lines' order is the timeline order.

## A3. Common jobs

### Change a project's status
In its year file, set `status:` to `"planned"`, `"in-progress"` or `"complete"`.

### Tick off progress stages
Set `stagesDone:` to how many stages are finished, counting from the top. For example, `stagesDone: 3` marks the first three done. The page shows "3 / 10 stages complete", a progress bar, and the next stage highlighted.

### Fill in results
In `results`, put the value in `achieved: ""`, e.g. `achieved: "487 m"`. Empty values show as N/A.

### Write up design decisions, problems, lessons
Replace `"Project not complete."` with your text. For several paragraphs, use a list:

```js
decisions: [
  "First paragraph…",
  "Second paragraph…",
],
```

### Add images
1. Put the image in that project's folder, e.g. `assets/img/rocket/cover.jpg`.
2. In the project, set `cover: "assets/img/rocket/cover.jpg"` (card) and/or `hero: "assets/img/rocket/hero.jpg"` (top of the project page).
3. For the gallery: `gallery: [{ src: "assets/img/rocket/1.jpg", caption: "Fins bonded" }, …]`. Visitors can click gallery images to enlarge them.

Keep each image under about 500 KB (export around 1600 px wide), or the site gets slow on phones. Empty image slots show a drawn placeholder.

### Add buttons to a project (report, video…)
```js
links: [{ label: "Design report (PDF)", url: "assets/files/report.pdf" }],
```

### Add a certification, or mark one complete
In `content/site.js` → `certifications`, copy a line and edit it:

```js
{ name: "…", provider: "…", year: "year-1", project: "my-new-project", status: "complete", date: "Completed March 2028", link: "https://credential-url" },
```

`project` is the id of the project it is used in (or `""`). Once `link` is filled in, a "Credential ↗" link appears.

### Add an achievement
In `content/site.js` → `about.achievements`, add a line at the top of the list.

### Change the readout numbers or graph on the home page
They belong to the current year: edit `home` in that year's file (see A2, "Home page numbers and graph"). "Now", Projects and Certifications are worked out automatically.

### Change the home page video
1. Export a short, silent MP4 (H.264, about 10–20 s, 1600 px wide, under about 3 MB).
2. Put it in `assets/video/` and set `hero.video` in `content/site.js` to its path. Optionally add a 960 px wide copy as `hero.videoSmall` for phones, and a still as `hero.poster` (shown while the video loads).
3. To remove the video, set `video: ""`.

The video is faded out at its edges so it melts into the page; the strength of that fade is the `mask-image` on `.vhero-media` in `assets/css/site.css`.

### Change the scroll story
- **Text:** edit `story.eyebrow`, `story.title` and the `story.chapters` list in `content/site.js`. Add or remove chapters freely; the scroll length adjusts by itself.
- **Animation:** the story plays a numbered image sequence (`001.webp`, `002.webp`, …) as you scroll. To use a different clip, export its frames into a new folder (one 1280 px set and one 720 px set for phones), then set `story.frames`, `story.framesSmall` and `story.frameCount`. With ffmpeg:

  ```
  ffmpeg -t 7 -i clip.mp4 -vf scale=1280:-2 -c:v libwebp -quality 72 assets/img/exploded/1280/%03d.webp
  ffmpeg -t 7 -i clip.mp4 -vf scale=720:-2  -c:v libwebp -quality 70 assets/img/exploded/720/%03d.webp
  ```
- **Remove it:** set `story: null`.

Visitors whose system asks for reduced motion get the last frame and all chapters listed instead.

## A4. Find everything still to fill in
Open the site with **`?todo`** on the end of the address, e.g. `http://localhost:8000/?todo`.

- Every empty result, missing image and missing credential link is outlined in orange.
- A button in the corner counts them and jumps between them.

Visitors never see this.

## A5. How the site works (for reference)
- **One page, smooth transitions.** The whole site is `index.html`. Pages are drawn from the content files and cross-fade with a soft slide.
- **Addresses:**

  | Page | Address |
  |---|---|
  | Home | `#/` |
  | Years (the journey) | `#/years` |
  | One year | `#/years/<id>`, e.g. `#/years/year-1` |
  | Projects | `#/projects` |
  | One project | `#/projects/<id>` |
  | Certifications | `#/certifications` |
  | About | `#/about` |

  Back and forward work as normal.
- **Old addresses still work.** `projects/rocket.html`, `certifications.html` and `index.html#about` redirect to the new pages, so links you've already shared don't break.
- **Search.** The **Jump to** button, **Ctrl K** / **⌘K** or the **/** key opens a quick search over every page, project, certification and action (email, CV, LinkedIn, theme).
- **Search** also covers every year.
- **Year pages** have a year switcher, the year's flight plan, its projects and certifications, and previous/next year links.
- **Project pages** have breadcrumbs (Projects / year), a contents rail that follows your scroll, previous/next links within the same year, and "More projects".
- **Theme.** Dark by default. The sun/moon button switches to light and remembers the choice. The embedded 3D viewer follows the theme.
- **Accessibility.** Animations are turned off for visitors whose system asks for reduced motion.

---

# Part B · The 3D rocket viewer

The viewer lives in `projects/rocket-viewer/` and appears on the rocket project page (set `viewer: true` on any project to show it there). Full screen: `projects/rocket-viewer/`.

## B1. What visitors can do
| Feature | How |
|---|---|
| **Launch preview** | Orange **Launch** button or **Space**. The rocket stands up on a rail, counts down, ignites and climbs to apogee with flame, smoke trail and live telemetry. **Abort** or **Esc** stops it |
| Orbit / zoom / pan | Drag, scroll / pinch, right-drag. Double-click a part to zoom to it |
| Part labels | Faint numbers that light up and show the name when you hover or select a part. `L` toggles them |
| Exploded view | **Explode** slider, or `E` |
| Part details | Click a part, number or list row: material, mass, quantity, position from the nose, size, description, plus a dimension line drawn on the model |
| Cutaway | `C`. The section view always faces you |
| **X-ray** | `X`. Every part turns glassy with its edges drawn, so the internals show. The hovered or selected part stays solid |
| Readout panel (top left) | Length, diameter, mass, CG, CP and stability margin. The margin turns green inside the 1–2 caliber target |
| **Layers** menu | CG/CP markers (`M`), station ruler (`R`), range grid (`G`), turntable when idle (`T`) |
| Assembly animation | `A`. Parts fly in, in build order |
| Colour modes, views, screenshot, side panel | Rest of the toolbar |

**Background:** a night-sky launch range in dark mode (stars, horizon glow, circular range grid, soft shadow) and a clean studio in light mode. To change its colours, edit the `--sky-*`, `--zenith`, `--horizon` and `--vignette` tokens at the top of `projects/rocket-viewer/css/viewer.css`. There's one block for dark and one for light.

**The launch numbers are illustrative.** They come from a simple vertical flight model (thrust, drag, gravity, mass burning off) using the rocket's total mass from your part masses and, until you choose a motor, a generic G-class thrust curve. The telemetry panel says which motor and mass it used. See B2 step 5 to load your real motor.

**Viewer settings** (colour mode, label style, turntable, which layers start on, start exploded) are in the editor's **What visitors see first** section.

## B2. Putting your real design in (no code, no JSON by hand)

### Step 1. Export STEP files
- **SolidWorks** (aft section): open the assembly, **File → Save As → STEP AP214**.
- **Fusion 360** (forward section): **File → Export → STEP**.

Name your components clearly before exporting, because those names become the part names. See `projects/rocket-viewer/models/README.md` for more detail.

### Step 2. Open the editor
Open the viewer with **`?edit`** on the end of the address, either on the live site (`https://andre-nieuwenhuis.github.io/projects/rocket-viewer/?edit`) or locally. An **Editor** tab appears, with a **setup checklist** at the top showing what's left.

### Step 3. Drop the STEP files onto the page
They load from your computer; nothing is uploaded anywhere. On each new section card:
- **Replaces placeholder:** pick the section it replaces (e.g. Aft section).
- Check **Software** and **Section name**.
- If the nose and tail are the wrong way round, tick **Flip**.
- If sections overlap or leave a gap, change **Gap after previous**. Negative means one section slides inside the other.

Units, the long axis, which end is the nose, and sizes are all worked out from your files. Nothing is fixed to the placeholder's dimensions.

### Step 4. Enter your numbers: the "Parts & numbers" table
Every part is listed once (identical parts like fins share a row, marked ×3). Type the **name**, **material** and **mass in grams for one of them**. The 3D view, total mass and CG update as you type.

**Prefer a spreadsheet?**
1. Click **Download as spreadsheet (.csv)** and open it in Excel or Google Sheets.
2. Fill in `display_name`, `material`, `mass_g_each`, `description` and `build_order`. Don't change the `section` and `part` columns.
3. Save as CSV, then click **Import filled-in spreadsheet**.

For a longer description, a custom colour, a link or explode tweaks, click the part in 3D and use the form in the **Details** tab.

### Step 5. Rocket, stability and launch motor
- Enter the **CP from OpenRocket**, in mm from the nose tip.
- Leave CG blank: it's calculated from your masses.
- Add anything not in the CAD (epoxy, paint, wadding) under **Masses not in the CAD**.
- **Launch preview motor:**
  1. On [ThrustCurve.org](https://www.thrustcurve.org), open your motor, choose **Download**, and save the **RASP (.eng)** file.
  2. In the editor, click **Load motor file (.eng)…**. The launch then uses the real thrust curve and propellant mass.

  The editor warns you if the motor is over 160 N·s. You can also enter the **drag coefficient (Cd)** from OpenRocket for a closer apogee; **Use generic** goes back to the placeholder.

### Step 6. Save
1. Click **Download rocket.json**.
2. Replace `projects/rocket-viewer/data/rocket.json` with it.
3. Copy your STEP files into `projects/rocket-viewer/models/`. The Save step lists exactly which files.
4. Commit and push.

The editor keeps a draft in your browser, so a refresh doesn't lose work.

## B3. Viewer reference
- **Everything the editor saves lives in one file:** `projects/rocket-viewer/data/rocket.json`, readable plain text. Sections are under `models`, part details under `parts`, the CP under `stability`, the launch motor under `flight`, and display settings under `viewer`. You can edit it by hand too, but the editor is easier.
- **Supported files:**

  | Format | Notes |
  |---|---|
  | STEP / IGES | Best. Keeps part names and the assembly |
  | STL | One part per file |
  | OBJ, 3MF, FBX | Each object becomes a part |
  | GLB / glTF | Each node becomes a part. Draco-compressed files work |

  Native `.SLDPRT`, `.SLDASM` and `.f3d` files can't be opened by any browser, so export STEP.
- **File size:** keep each model under about 20 MB, and never over 100 MB (GitHub's limit).
- **Address options:**

  | Add to the address | Effect |
  |---|---|
  | `?edit` | Editor |
  | `?embed` | Compact layout for embedding |
  | `?part=Fin` | Opens with that part selected |
  | `?theme=light` | Forces light theme |
  | `?config=data/other.json` | Loads a different rocket (e.g. a future TVC rocket) |

- **Placeholder data:** the current masses and the CP of 630 mm are estimates, so the page works before your CAD exists. The motor is shown as a generic 29 mm dummy, and the launch uses a generic G-class curve, because you haven't chosen one yet.
- **Tests:** `node projects/rocket-viewer/tests/core.test.mjs` runs the 24 tests of the maths, data handling and flight model.
- **Libraries:** [three.js](https://threejs.org) r170 (MIT) and [occt-import-js](https://github.com/kovacsv/occt-import-js) 0.0.23 (LGPL-2.1, STEP reading), loaded from jsDelivr. The viewer needs an internet connection.

---

# Part C · Publishing and files

## C1. Updating the live site
- **On github.com:** open the file, click the pencil icon, edit, then **Commit changes**.
- **GitHub Desktop:** edit the files on your computer and press **Push**.

The live site updates within a minute or two.

## C2. Previewing on your computer
The pages must be served, not double-clicked. In this folder run:

```
python -m http.server
```

Then open http://localhost:8000. VS Code's **Live Server** extension also works.

## C3. Files
```
index.html                 The whole site (one page; content is drawn from content/)
content/site.js            ← your details, home, about, certifications, education
content/years/foundation.js ← Foundation year: settings, flight plan, projects
content/years/year-1.js … year-4.js ← one file per later year (template at the bottom of each)
assets/css/site.css        All styling; colour and font tokens at the top
assets/js/site.js          Site engine: pages, transitions, search, menu (no need to edit)
assets/img/                Images, one folder per project, plus favicon.svg
assets/img/exploded/       Frames of the home page scroll story (1280 px and 720 px sets)
assets/video/              Home page background video, phone version and poster
assets/cv.pdf              Your CV (replace with the same name)
404.html                   "Page not found" page for wrong addresses
certifications.html        Redirects old links to the new Certifications page
projects/*.html            Redirect old project links to the new pages
projects/rocket-viewer/    The 3D viewer (Part B)
.nojekyll                  Tells GitHub Pages to serve files as they are
```

Plain HTML, CSS and JavaScript. No build step and nothing to install.

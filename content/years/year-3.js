/* ============================================================================
   YEAR 3 (2029 – 30)

   Everything about this year lives in this one file: its settings at the top
   and its projects in the "projects" list. See README → A2.

   show:    true  = this year appears on the site
            false = completely hidden (handy while you prepare it; open the site
                    with ?preview on the end of the address to see hidden years)
   status:  "current"  = the year you're in now (shown on the home page)
            "complete" = finished
            "upcoming" = not started yet (its page says so until you add projects)
   ========================================================================== */

YEAR({
  id: "year-3",
  label: "Year 3",
  short: "Year 3",
  dates: "2029 – 30",
  show: true,                       // false hides this year until you're ready
  status: "upcoming",               // change to "current" when it starts (and set last year to "complete")
  intro: "",                        // a sentence or two about this year
  upcoming: "I haven't started Year 3 yet. It begins in September 2029.",

  plan: null,                       // optional flight plan; copy the shape from foundation.js
  home: null,                       // optional home-page readout numbers / graph; copy the shape from foundation.js

  projects: [
    // Paste projects here, from the template at the bottom of this file.
  ],
});

/* ============================================================================
   TEMPLATE: copy everything between the two ✂ lines into the projects list
   above (between the [ and ]), then fill it in. Only id, title and status
   are required; delete any line you don't need. Full field list: README A2.
   ✂ ----------------------------------------------------------------------
    {
      id: "my-new-project",               // web address: #/projects/my-new-project (lowercase, dashes)
      title: "My new project",
      status: "planned",                  // "planned" | "in-progress" | "complete"
      featured: false,                    // true = big card at the top of this year
      tools: "SolidWorks · ANSYS",
      summary: "One or two sentences for the card and the top of the page.",
      github: "",
      links: [],                          // [{ label: "Report (PDF)", url: "assets/files/report.pdf" }]
      cover: "",                          // "assets/img/my-new-project/cover.jpg"
      hero: "",
      facts: [
        ["Tools", "SolidWorks · ANSYS"],
        ["Linked module", "MEC1234"],
      ],
      overview: "What it is and why it matters.",
      goals: ["First requirement", "Second requirement"],
      stages: ["First stage", "Second stage", "Third stage"],
      stagesDone: 0,
      results: [{ measure: "Something measured", target: "≤ 10%", achieved: "" }],
      decisions: "Project not complete.",
      problems: "Project not complete.",
      learned: "Project not complete.",
      gallery: [{ src: "", caption: "Caption" }],
    },
   ✂ ----------------------------------------------------------------------
   ========================================================================== */

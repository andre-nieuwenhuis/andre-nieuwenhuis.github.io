/* ============================================================================
   FOUNDATION YEAR (2026 – 27)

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
  id: "foundation",                 // web address: #/years/foundation (don't change once shared)
  label: "Foundation year",
  short: "Foundation",              // used in compact places (timeline, filters)
  dates: "2026 – 27",
  show: true,
  status: "current",
  intro: "My foundation year: learning MATLAB, Python, Arduino, SolidWorks and Fusion 360 properly, then putting each one to work on a part of my first rocket.",
  upcoming: "",                     // message shown while the year has no projects

  /* Shown on the home page only while this is the current year.
     stats: optional extra readout numbers next to "Now", "Projects" and "Certifications".
     graph: the flight-profile drawing. max = top of the altitude scale (m).
     Use home: null for nothing. */
  home: {
    stats: [],                      // extra readout numbers; none for now
    graph: {
      max: 500,
      apogee: "Apogee · 500 m",
      events: ["Ignition", "Burnout", "Parachute", "Landing"],
    },
  },

  /* "How the projects fit together": the flight plan on the home page and this
     year's page. Each step lists project ids from the list below. Set plan: null
     for a year without one. */
  plan: {
    title: "How the projects fit together",
    intro: "Before building the rocket, I'm learning each tool properly through online courses and then a project that produces a realistic parts of the rocket to develop the needed skills. MATLAB predicts the flight, SolidWorks and Fusion 360 design the airframe, Arduino measures the flight and Python will check the measurements against the predictions.",
    steps: [
      { label: "Predict", text: "MATLAB predicts the flight", projects: ["matlab-flight-simulator"] },
      { label: "Design",  text: "SolidWorks and Fusion 360 design the airframe", projects: ["solidworks-aft-section", "fusion-360-forward-section"] },
      { label: "Measure", text: "Arduino measures the flight", projects: ["arduino-flight-data-logger"] },
      { label: "Analyse", text: "Python checks the measurements against the predictions", projects: ["python-flight-log-analyser"] },
      { label: "Fly",     text: "All five tools combined", projects: ["rocket"] },
    ],
  },

  projects: [
    {
      id: "rocket",
      title: "G-motor rocket to 500 m",
      status: "planned",
      featured: true,
      tools: "All five tools combined",
      summary: "Brief project description is not yet available.",
      github: "https://github.com/andre-nieuwenhuis/rocket-project",
      links: [],
      cover: "",
      hero: "",
      viewer: true,
      facts: [
        ["Tools", "All five previously stated tools (check overview)"],
        ["Linked course", "Final project"],
        ["Motor", "Not yet planned"],
        ["Target apogee", "500 m"],
        ["Recovery", "Motor ejection, single parachute"],
        ["Next version", "Undecided"],
      ],
      overview: "Each of my skill projects builds one part of this rocket. The MATLAB simulator predicts the flight, SolidWorks and Fusion 360 design the airframe, the Arduino logger measures what actually happened, and the Python analyser compares the two. Bringing them together shows I can take a system from requirements to a flight-tested result.",
      goals: [
        "Reach close to 500 m apogee without going over",
        "Leave the launch rail at 15 m/s or faster",
        "Keep a stability margin of 1-2 calibers",
        "Land under parachute at 6 m/s or less, inside the field",
        "Predicted apogee within ±10% of the measured apogee",
      ],
      stages: [
        "Finish the five skill projects",
        "Integrate forward and aft sections, whole-rocket CG/CP check",
        "Final simulator and OpenRocket predictions",
        "E/F shakedown flights to test the logger and recovery",
        "G-motor flight to 500 m",
        "Post-flight analysis and design review",
      ],
      stagesDone: 0,
      results: [
        { measure: "Apogee", target: "~500 m", achieved: "" },
        { measure: "Rail exit speed", target: "≥ 15 m/s", achieved: "" },
        { measure: "Max velocity", target: "-", achieved: "" },
        { measure: "Landing speed", target: "≤ 6 m/s", achieved: "" },
        { measure: "Prediction error", target: "≤ 10%", achieved: "" },
      ],
      decisions: "Project not complete.",
      problems: "Project not complete.",
      learned: "Project not complete.",
      gallery: [{ src: "", caption: "Caption" }, { src: "", caption: "Caption" }, { src: "", caption: "Caption" }],
    },

    {
      id: "matlab-flight-simulator",
      title: "Rocket flight simulator",
      status: "in-progress",
      tools: "MATLAB · Simulink",
      summary: "A simulator that predicts apogee, rail exit speed, ejection delay, parachute size, landing speed and wind drift before anything is built.",
      github: "https://github.com/andre-nieuwenhuis/matlab-flight-simulator",
      links: [],
      cover: "",
      hero: "",
      facts: [
        ["Tools", "MATLAB · Simulink"],
        ["Linked course", "MATLAB and Simulink courses"],
        ["Language", "MATLAB, Simulink"],
        ["Solver", "ode45 with events"],
        ["Motor data", "ThrustCurve.org RASP file"],
        ["Outputs", "Plots, CSV, summary report"],
      ],
      overview: "Built from scratch, stage by stage, with every stage checked against a known answer before moving on. It validates the core against a hand-derived case, models the full flight from pad to landing in two integration stages, compares a Simulink model against the MATLAB one, and sweeps mass, drag and motor variation to show how much margin the design needs.",
      goals: [
        "Core model within 0.1% of a hand-derived validation case",
        "Predict apogee, max velocity, rail exit speed and time to apogee",
        "Choose the ejection delay closest to apogee",
        "Size the parachute and predict landing speed and wind drift",
        "Simulink model within 0.5% of MATLAB",
        "Parameter sweeps and the rocket mass that gives exactly 500 m",
        "Self-checks and design goals reported as PASS / FAIL",
      ],
      stages: [
        "Requirements and hand calculations",
        "Parameters and motor data",
        "Core ascent model, validated",
        "Realistic ascent with drag and mass loss",
        "Ejection delay, parachute and landing",
        "Wind drift and field check",
        "Simulink model of the ascent",
        "Parameter studies",
        "Verification, comparisons and goals",
        "Package into one script",
      ],
      stagesDone: 0,
      results: [
        { measure: "Validation error", target: "≤ 0.1%", achieved: "" },
        { measure: "Predicted apogee", target: "-", achieved: "" },
        { measure: "Chosen ejection delay", target: "-", achieved: "" },
        { measure: "Simulink vs MATLAB", target: "≤ 0.5%", achieved: "" },
        { measure: "OpenRocket apogee difference", target: "≤ 5%", achieved: "" },
      ],
      decisions: "Project not complete.",
      problems: "Project not complete.",
      learned: "Project not complete.",
      gallery: [{ src: "", caption: "Caption" }, { src: "", caption: "Caption" }, { src: "", caption: "Caption" }],
    },

    {
      id: "arduino-flight-data-logger",
      title: "Flight data logger",
      status: "planned",
      tools: "Arduino · C++",
      summary: "A flight computer that records altitude, acceleration and rotation during the flight, so the simulator's predictions can be checked against reality.",
      github: "https://github.com/andre-nieuwenhuis/arduino-flight-data-logger",
      links: [],
      cover: "",
      hero: "",
      facts: [
        ["Tools", "Arduino · C++"],
        ["Linked course", "Arduino Fundamentals"],
        ["Board", "Arduino Nano format"],
        ["Sensors", "Barometer, IMU (±16 g+), gyro"],
        ["Storage", "SD card or SPI flash"],
        ["States", "Pad → boost → coast → apogee → descent → landed"],
      ],
      overview: "Overview not yet available.",
      goals: [
        "Log time, altitude, acceleration, rotation, state and battery voltage at a fixed rate",
        "Pre-launch buffer so the launch is never missed",
        "Detect flight phases reliably with debounced thresholds",
        "At least 1 hour armed on the pad",
        "Beep out max altitude after landing",
        "Log format shared with the Python analyser",
      ],
      stages: [
        "Starter kit, requirements and log format",
        "Sensors on breadboard and calibration",
        "Fixed-rate logging",
        "State machine, tested with simulated flights",
        "Self-checks, arming and beep-out",
        "Soldered sled and battery tests",
        "Environmental tests",
        "Shakedown flight, then G flight",
      ],
      stagesDone: 0,
      results: [
        { measure: "Sample rate", target: "-", achieved: "" },
        { measure: "Battery life armed", target: "≥ 1 h", achieved: "" },
        { measure: "Max acceleration logged", target: "-", achieved: "" },
        { measure: "Apogee (barometer)", target: "-", achieved: "" },
      ],
      decisions: "Project not complete.",
      problems: "Project not complete.",
      learned: "Project not complete.",
      gallery: [{ src: "", caption: "Caption" }, { src: "", caption: "Caption" }, { src: "", caption: "Caption" }],
    },

    {
      id: "python-flight-log-analyser",
      title: "Flight log analyser",
      status: "planned",
      tools: "Python · numpy · pandas · matplotlib",
      summary: "A tool that turns raw logger files into trustworthy flight numbers, compares them with the predictions and reports whether the flight met its goals.",
      github: "https://github.com/andre-nieuwenhuis/python-flight-log-analyser",
      links: [],
      cover: "",
      hero: "",
      facts: [
        ["Tools", "Python · numpy · pandas · matplotlib"],
        ["Linked course", "Python for Everybody · IBM Data Analysis with Python"],
        ["Language", "Python 3"],
        ["Libraries", "numpy, pandas, matplotlib, pytest"],
        ["Inputs", "Logger CSV, simulator and OpenRocket output"],
        ["Output", "Plots and Markdown/HTML report"],
      ],
      overview: "It is the bridge between prediction and measurement. It survives bad data (dropped lines, truncated files, clipped sensors), produces a data-quality report before trusting any result, detects flight events, and generates plots and a written report from one command. It is tested against synthetic flights with a known answer.",
      goals: [
        "Load logger, motor, simulator and OpenRocket data",
        "Data-quality report before any result is trusted",
        "Detect launch, burnout, apogee, ejection and landing",
        "Compute apogee, max velocity, rail exit speed and descent rate",
        "Compare with predictions and check the ±10% goal",
        "Full pytest suite on synthetic flights",
        "Store and compare multiple flights",
      ],
      stages: [
        "Spec and setup",
        "Synthetic flight generator",
        "Loader and data model",
        "Validation and quality report",
        "Signal processing",
        "Event detection",
        "Metrics and flight summary",
        "Prediction comparison",
        "Plots and report",
        "Command-line tool and packaging",
        "Multi-flight database",
        "Real-data rehearsal",
      ],
      stagesDone: 0,
      results: [
        { measure: "Test suite", target: "-", achieved: "" },
        { measure: "Measured apogee", target: "-", achieved: "" },
        { measure: "Prediction error", target: "≤ 10%", achieved: "" },
      ],
      decisions: "Project not complete.",
      problems: "Project not complete.",
      learned: "Project not complete.",
      gallery: [{ src: "", caption: "Caption" }, { src: "", caption: "Caption" }, { src: "", caption: "Caption" }],
    },

    {
      id: "solidworks-aft-section",
      title: "Motor mount and fin can",
      status: "planned",
      tools: "SolidWorks",
      summary: "The fully parametric aft section of the rocket: motor tube, centring rings, through-the-wall fins, motor retainer and rail buttons.",
      github: "https://github.com/andre-nieuwenhuis/solidworks-aft-section",
      links: [],
      cover: "",
      hero: "",
      facts: [
        ["Tools", "SolidWorks"],
        ["Linked course", "CSWA"],
        ["Software", "SolidWorks"],
        ["Motor", "29 mm"],
        ["Fins", "Through-the-wall"],
        ["Outputs", "Drawings, BOM, DXF, STL, STEP"],
      ],
      overview: "It carries the motor's thrust into the airframe, holds the motor in against the ejection charge and sets the rocket's stability with the fins. The model is driven by one set of global variables, so changing the motor, fin count or body diameter rebuilds the whole assembly. It produces real mass and CG numbers for the simulator, plus drawings and cut/print files.",
      goals: [
        "Fully parametric from one equation set",
        "Clear thrust path from motor to body tube",
        "Positive motor retention",
        "Fins sized for 1-2 calibers stability",
        "Modelled mass within 10% of real parts",
        "Interference-free assembly",
        "Part and assembly drawings with BOM",
      ],
      stages: [
        "Requirements and interface spec",
        "OpenRocket sizing pass",
        "Global variables and reference geometry",
        "Motor tube, thrust ring and dummy motors",
        "Centring rings",
        "Fins",
        "Lower body tube",
        "Retainer, rail buttons, shock cord anchor",
        "Assembly and flex test",
        "Materials and mass properties",
        "Drawings",
        "Manufacture and build",
        "Integration with the forward section",
      ],
      stagesDone: 0,
      results: [
        { measure: "Modelled vs real mass", target: "≤ 10%", achieved: "" },
        { measure: "Stability margin", target: "1-2 cal", achieved: "" },
        { measure: "Interference check", target: "Clean", achieved: "" },
      ],
      decisions: "Project not complete.",
      problems: "Project not complete.",
      learned: "Project not complete.",
      gallery: [{ src: "", caption: "Caption" }, { src: "", caption: "Caption" }, { src: "", caption: "Caption" }],
    },

    {
      id: "fusion-360-forward-section",
      title: "Nose cone, avionics bay and sled",
      status: "planned",
      tools: "Fusion 360 · 3D printing",
      summary: "The parametric, 3D-printed forward section: an ogive nose cone with adjustable ballast, a sealed avionics bay and a removable sled for the flight data logger.",
      github: "https://github.com/andre-nieuwenhuis/fusion-360-forward-section",
      links: [],
      cover: "",
      hero: "",
      facts: [
        ["Tools", "Fusion 360 · 3D printing"],
        ["Linked course", "Fusion 360 course"],
        ["Software", "Fusion 360"],
        ["Nose shape", "Tangent ogive"],
        ["Material", "PETG or ASA"],
        ["Outputs", "Drawings, STL, STEP"],
      ],
      overview: "It gives the rocket a low-drag nose, protects the electronics, gives the barometer clean static pressure and anchors the recovery system. Print tolerances come from tested coupons, and the parts are designed to be printed, assembled and opened at the launch field.",
      goals: [
        "Fully parametric from one parameter table",
        "Sealed avionics bay with sized static vents",
        "Sled restrains electronics for 15-20 g",
        "Ballast pocket to trim the CG",
        "Print clearances from tested coupons",
        "Modelled mass within 10% of printed parts",
        "Clean fit with the SolidWorks aft section",
      ],
      stages: [
        "Requirements and interface spec",
        "OpenRocket sizing pass",
        "Parameter skeleton",
        "Print tolerance coupons",
        "Nose cone",
        "Avionics bay",
        "Electronics sled",
        "Assembly and joints",
        "Materials and physical properties",
        "Drawings",
        "Manufacture and build",
        "Integration",
        "Flight and review",
      ],
      stagesDone: 0,
      results: [
        { measure: "Modelled vs real mass", target: "≤ 10%", achieved: "" },
        { measure: "Sled g-rating", target: "15-20 g", achieved: "" },
        { measure: "Separation test", target: "-", achieved: "" },
      ],
      decisions: "Project not complete.",
      problems: "Project not complete.",
      learned: "Project not complete.",
      gallery: [{ src: "", caption: "Caption" }, { src: "", caption: "Caption" }, { src: "", caption: "Caption" }],
    },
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

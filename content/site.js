/* ============================================================================
   SITE CONTENT: your details, home page, about, certifications, education.
   Each year (and its projects) lives in its own file in content/years/.

   How to edit:
   - Change the text between the quotes. Keep the quotes and the comma at the end.
   - Text may contain simple HTML, e.g. <a href="...">link</a> or <b>bold</b>.
   - Save, refresh the page, then commit and push.
   ========================================================================== */

window.SITE = {

  /* ---------- You ---------- */
  name: "Andre Nieuwenhuis",
  role: "Aerospace engineering student · University of Sheffield",
  email: "andre.nieuwenhuis07@gmail.com",
  linkedin: "https://www.linkedin.com/in/andr%C3%A9-nieuwenhuis-537541369/",
  github: "https://github.com/andre-nieuwenhuis",
  cv: "assets/cv.pdf",            // replace the PDF and keep this name

  /* Shown in Google results and link previews */
  description: "Andre Nieuwenhuis: engineering student at the University of Sheffield building a 500 m rocket with MATLAB, Python, Arduino, SolidWorks and Fusion 360.",

  /* ---------- Home page: top section ---------- */
  hero: {
    eyebrow: "Engineering portfolio",
    headline: "Engineering student building a rocket from scratch.",
    lede: "I'm Andre, an engineering student at the University of Sheffield aiming for a career in aerospace. I'm working towards a small G-motor rocket that flies to 500 m. Each of my projects below builds one part of it.",
    tags: ["MATLAB", "Simulink", "Python", "Arduino / C++", "SolidWorks", "Fusion 360", "3D printing"],

    /* Background video behind the top section. It plays muted on a loop and
       fades out at its edges into the page. "videoSmall" is used on phones.
       Set video: "" to switch the background off. */
    video: "assets/video/hero-rocket.mp4",
    videoSmall: "assets/video/hero-rocket-960.mp4",
    poster: "assets/video/hero-rocket-poster.jpg",
  },

  /* ---------- Home page: scroll story (right under the top section) ----------
     As visitors scroll, the rocket comes apart frame by frame and the
     chapters below swap in one after another.
     frames:     folder of numbered images 001.webp, 002.webp … (one per frame).
                 "framesSmall" is the lighter set used on phones.
     frameCount: how many images are in each folder.
     chapters:   add, remove or reorder freely; the scroll length adjusts.
     Set story: null to remove the section. */
  story: {
    eyebrow: "Inside the rocket",
    title: "Taking the rocket apart, one part at a time.",
    frames: "assets/img/exploded/1280/",
    framesSmall: "assets/img/exploded/720/",
    frameCount: 168,
    chapters: [
      { title: "It starts as one airframe.", text: "From the outside a rocket is a single tube. Mine is designed in two halves: the aft section in SolidWorks and the forward section in Fusion 360." },
      { title: "Then the shell opens up.", text: "Inside sit the parts that make it fly: the motor mount and fins at the back, the avionics bay in the middle, the parachute and nose cone up front." },
      { title: "Every part is a project.", text: "Each project on this site builds one of these parts, from the MATLAB simulator that predicts the flight to the Arduino logger that records it." },
      { title: "Together they fly to 500 m.", text: "Laid out, every piece has a job. Assembled, they make a G-motor rocket aiming for 500 m and a slow landing under a single parachute." },
    ],
  },

  /* ---------- Home page: flight profile section ----------
     The graph and readout numbers themselves come from the current year's
     "home" block (content/years/foundation.js). This is the line above them. */
  profile: {
    title: "Flight profile",
    intro: "The flight I'm designing for: a G-motor climb to 500 m, then down under a single parachute.",

    /* The readout numbers (e.g. Target apogee) and the flight-profile graph
       belong to a year: see "home" in content/years/foundation.js. They show
       only while that year is the featured (current) one. */
  },

  /* ---------- Intros for the Years and Projects pages ---------- */
  yearsIntro: "My degree, one year at a time. Each year has its own projects, building on the last.",
  projectsIntro: "Every project, grouped by the year I did it.",

  /* ---------- About page ---------- */
  about: {
    paragraphs: [
      "My passion for aerospace engineering comes from wanting to truly understand how design, materials and technology work together to push the limits of what we can achieve. I chose to write my EPQ on quantum mechanics and engineering because I wanted a topic that would challenge me beyond the classical mechanics I already knew, and I came away fascinated by how principles like superposition and entanglement lie behind some of today’s most advanced technology. This is what has now led me to study for an MEng in Aerospace Engineering at the University of Sheffield, a field that constantly challenges me to think bigger. Throughout my time at university, I’ll be working on engineering projects alongside my degree and publishing them here.",
    ],
    /* One line each. Add new ones at the top. */
    achievements: [
      "I will add milestone achievements as they happen.",
    ],
    contactText: "The best way to reach me is by email. You can also find me on LinkedIn and GitHub.",
  },

  /* ---------- Certifications page ----------
     status:  "planned" | "in-progress" | "complete"
     date:    any text, e.g. "Uncomplete" or "Completed March 2027"
     link:    credential URL; leave "" until you have one
     project: id of the project it is applied in (or "")
     year:    id of the year it belongs to, e.g. "foundation" or "year-1" */
  certificationsIntro: "Recognised courses and exams, each followed by a project that puts the skill to work on my rocket.",
  certifications: [
    { name: "MathWorks MATLAB Onramp, Proficiency and Advanced Programming Skills", provider: "MathWorks", year: "foundation", project: "matlab-flight-simulator", status: "in-progress", date: "Uncomplete", link: "" },
    { name: "Mathworks Simulink Onramp, Proficiency and Fundamentals", provider: "MathWorks", year: "foundation", project: "matlab-flight-simulator", status: "in-progress", date: "Uncomplete", link: "" },
    { name: "Certified SolidWorks Associate (CSWA)", provider: "Dassault Systèmes", year: "foundation", project: "solidworks-aft-section", status: "planned", date: "Uncomplete", link: "" },
    { name: "Fusion 360 course", provider: "Autodesk / course provider", year: "foundation", project: "fusion-360-forward-section", status: "planned", date: "Uncomplete", link: "" },
    { name: "Python for Everybody Online Course", provider: "University of Michigan", year: "foundation", project: "python-flight-log-analyser", status: "planned", date: "Uncomplete", link: "" },
    { name: "Data Analysis with Python", provider: "IBM", year: "foundation", project: "python-flight-log-analyser", status: "planned", date: "Uncomplete", link: "" },
    { name: "Arduino Fundamentals", provider: "Arduino", year: "foundation", project: "arduino-flight-data-logger", status: "planned", date: "Uncomplete", link: "" },
  ],

  education: [
    { title: "MEng Aerospace Engineering", place: "University of Sheffield", dates: "2026 - 2031" },
  ],
};

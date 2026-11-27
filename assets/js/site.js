/* Site engine: builds every page from content/site.js and content/years/*.js.
   You shouldn't need to edit this file to change your content. */
(function () {
  "use strict";

  var S = window.SITE || {};
  var root = document.documentElement;
  var main = document.getElementById("main");
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TODO = /[?&]todo\b/.test(location.search);
  var PREVIEW = /[?&]preview\b/.test(location.search);

  var STATUS = {
    "planned": { label: "Planned" },
    "in-progress": { label: "In progress" },
    "complete": { label: "Complete" }
  };
  var YSTATUS = {
    "current": { label: "Current year", cls: "in-progress" },
    "complete": { label: "Complete", cls: "complete" },
    "upcoming": { label: "Upcoming", cls: "planned" }
  };

  /* ------------------------------------------------------------ years & projects
     Y  = the years visitors can see (all of them with ?preview)
     P  = every project in those years, in order; each knows its year as p._year */
  var Y = (window.YEARS || []).filter(function (y) { return y && y.id && (y.show !== false || PREVIEW); });
  var P = [];
  Y.forEach(function (y, i) {
    y._index = i;
    y.projects = (y.projects || []).filter(function (p) { return p && p.id && p.title; });
    y.projects.forEach(function (p) { p._year = y; P.push(p); });
  });
  var HIDDEN = {};
  (window.YEARS || []).forEach(function (y) { if (y && y.id && Y.indexOf(y) < 0) HIDDEN[y.id] = true; });
  S.certifications = (S.certifications || []).filter(function (c) { return !(c && HIDDEN[c.year]); });
  var CURRENT = Y.filter(function (y) { return y.status === "current"; })[0] ||
    Y.filter(function (y) { return y.projects.length; }).slice(-1)[0] || Y[0] || null;

  /* ------------------------------------------------------------ helpers */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Content fields may contain simple HTML on purpose.
  function rich(s) { return s == null ? "" : String(s); }
  function paras(v) {
    var list = Array.isArray(v) ? v : (v ? [v] : []);
    return list.map(function (t) { return "<p>" + rich(t) + "</p>"; }).join("");
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function statusOf(s) { return STATUS[s] || STATUS.planned; }
  function badge(s) {
    var k = STATUS[s] ? s : "planned";
    return '<span class="status ' + k + '"><i></i>' + statusOf(k).label + "</span>";
  }
  function ybadge(y) {
    var st = YSTATUS[y.status] || YSTATUS.upcoming;
    return '<span class="status ' + st.cls + '"><i></i>' + st.label + "</span>" + (y.show === false ? '<span class="hidden-tag mono">Hidden</span>' : "");
  }
  function project(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  function year(id) { for (var i = 0; i < Y.length; i++) if (Y[i].id === id) return Y[i]; return null; }
  function href(route) { return "#/" + route; }
  function isEmpty(v) { return v == null || String(v).trim() === "" || String(v).trim().toUpperCase() === "N/A"; }
  function todo(cls) { return TODO ? " todo" + (cls ? " " + cls : "") : ""; }
  function ext(url) { return /^https?:/.test(url) ? ' target="_blank" rel="noopener"' : ""; }
  function arrow() { return '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'; }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function yearCount(y) { return y.projects.length ? plural(y.projects.length, "project", "projects") : "Not started yet"; }

  function placeholderArt(label, path) {
    return '<div class="ph' + todo() + '" role="img" aria-label="' + esc(label) + '">' +
      '<svg viewBox="0 0 120 60" aria-hidden="true"><path d="M8 52h104" class="g"/><path d="M60 8c6 6 8 14 8 22v10H52V30c0-8 2-16 8-22z"/><path d="M52 34l-6 9h6M68 34l6 9h-6M57 43h6l-3 6z"/></svg>' +
      "<span>" + esc(label) + "</span>" + (TODO && path ? "<code>" + esc(path) + "</code>" : "") + "</div>";
  }
  function image(src, alt, path, cls) {
    if (src) return '<img class="' + (cls || "") + '" src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async">';
    return placeholderArt(alt, path);
  }

  /* ------------------------------------------------------------ shared chrome */
  function counts(list) {
    var c = { planned: 0, "in-progress": 0, complete: 0 };
    list.forEach(function (x) { c[STATUS[x.status] ? x.status : "planned"]++; });
    return c;
  }

  function buildChrome() {
    document.getElementById("brandName").textContent = S.name || "";
    var cv = document.getElementById("cvBtn");
    if (S.cv) cv.href = S.cv; else cv.hidden = true;

    var routes = [["#/", "Home", CURRENT ? CURRENT.label + " and flight plan" : "Overview"],
      ["#/years", "Years", Y.map(function (y) { return y.short || y.label; }).join(" → ")],
      ["#/projects", "Projects", plural(P.length, "project", "projects")],
      ["#/certifications", "Certifications", plural((S.certifications || []).length, "course and exam", "courses and exams")],
      ["#/about", "About", "Background and contact"]];
    document.getElementById("menuList").innerHTML = routes.map(function (r, i) {
      return '<li style="--i:' + i + '"><a href="' + r[0] + '"><span class="n">' + pad(i + 1) + "</span><b>" + r[1] + "</b><small>" + esc(r[2]) + "</small></a></li>";
    }).join("");
    document.getElementById("menuFoot").innerHTML = contactLinks(true);

    var yr = new Date().getFullYear();
    document.getElementById("footer").innerHTML =
      '<div class="wrap foot">' +
        '<div class="foot-left"><span class="mono">&copy; ' + yr + " " + esc(S.name) + '</span><span class="foot-role">' + esc(S.role) + "</span></div>" +
        '<div class="foot-links">' + contactLinks(false) + "</div>" +
        '<button class="to-top mono" type="button" id="toTop">Back to top ↑</button>' +
      "</div>";
    document.getElementById("toTop").addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }); });
    var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    document.getElementById("jumpKey").textContent = mac ? "⌘K" : "Ctrl K";
    if (PREVIEW) {
      var b = document.createElement("div");
      b.className = "preview-bar mono";
      b.textContent = "Preview: hidden years are showing. Visitors don't see them.";
      document.body.appendChild(b);
    }
  }

  function contactLinks(big) {
    var l = [];
    if (S.email) l.push('<a href="mailto:' + esc(S.email) + '">Email</a>');
    if (S.linkedin) l.push('<a href="' + esc(S.linkedin) + '" target="_blank" rel="noopener">LinkedIn</a>');
    if (S.github) l.push('<a href="' + esc(S.github) + '" target="_blank" rel="noopener">GitHub</a>');
    if (S.cv) l.push('<a href="' + esc(S.cv) + '" target="_blank" rel="noopener">CV</a>');
    return l.join(big ? "" : '<span class="dot">·</span>');
  }

  /* ------------------------------------------------------------ cards */
  function card(p, opts) {
    opts = opts || {};
    return '<a class="card' + (opts.big ? " big" : "") + '" href="' + href("projects/" + p.id) + '" data-reveal data-status="' + esc(p.status) + '" data-year="' + esc(p._year.id) + '">' +
      '<div class="thumb">' + image(p.cover, p.title, "assets/img/" + p.id + "/cover.jpg") + "</div>" +
      '<div class="card-body">' +
        '<div class="card-top">' + badge(p.status) + '<span class="idx mono">' + (opts.showYear ? esc(p._year.short || p._year.label) + " · " : "") +
          (opts.index != null ? pad(opts.index) : "") + "</span></div>" +
        "<h3>" + esc(p.title) + "</h3>" +
        '<p class="meta mono">' + esc(p.tools) + "</p>" +
        "<p class=\"sum\">" + rich(p.summary) + "</p>" +
        '<span class="card-more">View project ' + arrow() + "</span>" +
      "</div></a>";
  }

  /* The journey: every visible year as a node on one track. */
  function journey(opts) {
    opts = opts || {};
    if (!Y.length) return "";
    return '<ol class="journey' + (opts.large ? " large" : "") + '" style="--n:' + Y.length + '">' + Y.map(function (y, i) {
      var st = y.status || "upcoming";
      return '<li class="jnode ' + esc(st) + (opts.active === y ? " active" : "") + '" data-reveal style="--d:' + i + '">' +
        '<a href="' + href("years/" + y.id) + '">' +
          '<span class="jdot" aria-hidden="true"></span>' +
          '<span class="jlabel">' + esc(y.label) + (y.show === false ? ' <em class="hidden-tag mono">Hidden</em>' : "") + "</span>" +
          '<span class="jdates mono">' + esc(y.dates || "") + "</span>" +
          '<span class="jcount mono">' + (st === "current" ? "Now · " : "") + esc(yearCount(y)) + "</span>" +
        "</a></li>";
    }).join("") + "</ol>";
  }

  function planBlock(y, num) {
    var m = y && y.plan;
    if (!m || !m.steps || !m.steps.length) return "";
    return sectionHead(num, m.title || "How the projects fit together", m.intro) +
      '<ol class="plan" style="--steps:' + m.steps.length + '">' + m.steps.map(function (st, i) {
        var items = (st.projects || []).map(project).filter(Boolean);
        return '<li data-reveal style="--d:' + i + '"><span class="step mono">' + pad(i + 1) + " · " + esc(st.label) + "</span>" +
          '<p class="step-text">' + esc(st.text || "") + "</p>" +
          items.map(function (p) {
            return '<a class="plan-link" href="' + href("projects/" + p.id) + '"><span class="pdot ' + esc(p.status) + '"></span><span>' + esc(p.title) + "</span>" + arrow() + "</a>";
          }).join("") + "</li>";
      }).join("") + "</ol>";
  }

  /* ------------------------------------------------------------ pages */
  function pageHome() {
    var h = S.hero || {};
    var home = (CURRENT && CURRENT.home) || {};
    var pc = counts(P), cc = counts(S.certifications || []);
    var stats = (home.stats || []).slice();
    if (CURRENT) stats.unshift({ label: "Now", value: CURRENT.short || CURRENT.label, sub: CURRENT.dates || "" });
    stats.push({ label: "Projects", value: P.length, sub: pc["in-progress"] ? pc["in-progress"] + " in progress" : "" });
    stats.push({ label: "Certifications", value: (S.certifications || []).length, sub: cc["in-progress"] ? cc["in-progress"] + " in progress" : "" });
    var cy = CURRENT;
    var featured = cy ? (cy.projects.filter(function (p) { return p.featured; })[0] || cy.projects[0]) : null;

    var n = 0;
    function num() { n++; return pad(n); }
    var pf = S.profile || {};
    var st = S.story && S.story.chapters && S.story.chapters.length && S.story.frameCount ? S.story : null;

    return '<section class="hero vhero night">' +
        (h.video ? '<div class="vhero-media" aria-hidden="true"><video class="vhero-video" muted loop playsinline autoplay preload="auto"' + (h.poster ? ' poster="' + esc(h.poster) + '"' : "") + ">" +
          (h.videoSmall ? '<source src="' + esc(h.videoSmall) + '" type="video/mp4" media="(max-width: 760px)">' : "") +
          '<source src="' + esc(h.video) + '" type="video/mp4"></video><div class="vhero-scrim"></div></div>' : "") +
        '<div class="wrap vhero-copy">' +
          '<p class="eyebrow mono" data-reveal>' + esc(h.eyebrow || "") + "</p>" +
          '<h1 data-reveal style="--d:1">' + rich(h.headline) + "</h1>" +
          '<p class="lede" data-reveal style="--d:2">' + rich(h.lede) + "</p>" +
          '<div class="hero-links" data-reveal style="--d:3">' +
            '<a class="btn primary" href="#/projects">See projects ' + arrow() + "</a>" +
            (S.cv ? '<a class="btn" href="' + esc(S.cv) + '" target="_blank" rel="noopener">Download CV</a>' : "") +
            (S.github ? '<a class="btn ghost" href="' + esc(S.github) + '" target="_blank" rel="noopener">GitHub</a>' : "") +
          "</div>" +
          '<ul class="tags" data-reveal style="--d:4">' + (h.tags || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
        "</div>" +
        (st ? '<button class="scroll-cue mono" type="button" data-scroll-to="story" data-reveal style="--d:6"><span>Scroll</span><i aria-hidden="true"></i></button>' : "") +
      "</section>" +

      (st ? storyBlock(st, num()) : "") +

      '<section class="block profile"><div class="wrap">' +
        sectionHead(num(), pf.title || "Flight profile", rich(pf.intro || "")) +
        '<div class="profile-grid' + (home.graph ? "" : " no-art") + '">' +
        (home.graph ? '<div class="hero-art" data-reveal>' + trajectorySVG(home.graph) + "</div>" : "") +
        '<dl class="readout" data-reveal style="--d:1">' + stats.map(function (s) {
          return "<div><dt>" + esc(s.label) + "</dt><dd>" + esc(s.value) + (s.sub ? "<small>" + esc(s.sub) + "</small>" : "") + "</dd></div>";
        }).join("") + "</dl></div></div></section>" +

      (Y.length > 1 ? '<section class="block"><div class="wrap">' +
        sectionHead(num(), "The journey", rich(S.yearsIntro)) + journey({ active: cy }) +
      "</div></section>" : "") +

      (cy ? '<section class="block"><div class="wrap">' +
        '<p class="eyebrow mono now-eyebrow" data-reveal>Now · ' + esc(cy.label) + " · " + esc(cy.dates || "") + "</p>" +
        (function (k) { return planBlock(cy, k) || sectionHead(k, cy.label, rich(cy.intro)); })(num()) +
      "</div></section>" : "") +

      (featured ? '<section class="block"><div class="wrap">' +
        sectionHead(num(), "Featured project", "") + card(featured, { big: true }) +
        '<div class="center row-btns"><a class="btn" href="' + href("years/" + cy.id) + '">' + esc(cy.label) + " " + arrow() + '</a><a class="btn" href="#/projects">All ' + plural(P.length, "project", "projects") + " " + arrow() + "</a></div>" +
      "</div></section>" : "") +

      '<section class="block"><div class="wrap">' + sectionHead(num(), "Get in touch", rich((S.about || {}).contactText)) +
        contactPanel() + "</div></section>";
  }

  /* The scroll story: a tall section whose inner stage sticks to the screen
     while the rocket frames and chapters advance with the scroll. */
  function storyBlock(st, k) {
    var ch = st.chapters;
    return '<section class="story night" id="story" style="--chapters:' + ch.length + '" aria-label="' + esc(st.eyebrow || "Scroll story") + '">' +
      '<div class="story-stage">' +
        '<div class="wrap story-head">' +
          '<p class="eyebrow mono"><span class="sec-num">' + k + "</span>" + esc(st.eyebrow || "") + "</p>" +
          '<h2 class="story-title">' + rich(st.title || "") + "</h2>" +
          '<div class="story-chapters">' + ch.map(function (c, i) {
            return '<article class="chapter' + (i === 0 ? " on" : "") + '" data-chapter="' + i + '">' +
              '<p class="chapter-n mono">' + pad(i + 1) + " / " + pad(ch.length) + "</p>" +
              "<h3>" + rich(c.title) + "</h3><p>" + rich(c.text) + "</p></article>";
          }).join("") + "</div>" +
        "</div>" +
        '<div class="story-visual"><canvas class="story-canvas" role="img" aria-label="The rocket separating into its parts"></canvas></div>' +
        '<ol class="story-ticks" aria-hidden="true">' + ch.map(function (c, i) { return '<li' + (i === 0 ? ' class="on"' : "") + "></li>"; }).join("") + "</ol>" +
      "</div></section>";
  }

  function sectionHead(num, title, intro) {
    return '<header class="sec-head" data-reveal><span class="sec-num mono">' + num + "</span><h2>" + esc(title) + "</h2>" +
      (intro ? '<p class="sec-intro">' + intro + "</p>" : "") + "</header>";
  }

  function contactPanel() {
    return '<div class="contact" data-reveal>' +
      (S.email ? '<div class="contact-main"><span class="k mono">Email</span><a class="email" href="mailto:' + esc(S.email) + '">' + esc(S.email) + "</a>" +
        '<button class="btn small" type="button" data-copy="' + esc(S.email) + '">Copy</button></div>' : "") +
      '<div class="contact-links">' +
        (S.linkedin ? '<a class="btn" href="' + esc(S.linkedin) + '" target="_blank" rel="noopener">LinkedIn ↗</a>' : "") +
        (S.github ? '<a class="btn" href="' + esc(S.github) + '" target="_blank" rel="noopener">GitHub ↗</a>' : "") +
        (S.cv ? '<a class="btn" href="' + esc(S.cv) + '" target="_blank" rel="noopener">CV (PDF) ↗</a>' : "") +
      "</div></div>";
  }

  function yearSwitch(active) {
    if (Y.length < 2) return "";
    return '<nav class="year-switch" aria-label="Years" data-reveal style="--d:3">' + Y.map(function (y) {
      return '<a href="' + href("years/" + y.id) + '"' + (y === active ? ' aria-current="page"' : "") + ' class="' + esc(y.status || "upcoming") + '">' +
        '<span class="pdot ' + ((YSTATUS[y.status] || YSTATUS.upcoming).cls) + '"></span>' + esc(y.short || y.label) + "</a>";
    }).join("") + "</nav>";
  }

  function pageYears() {
    return '<div class="wrap page-head">' +
        '<p class="eyebrow mono" data-reveal>Years</p>' +
        '<h1 data-reveal style="--d:1">' + (Y.length > 1 ? esc(Y[0].short || Y[0].label) + " to " + esc(Y[Y.length - 1].short || Y[Y.length - 1].label) : "Years") + "</h1>" +
        '<p class="lede" data-reveal style="--d:2">' + rich(S.yearsIntro) + "</p>" +
      "</div>" +
      '<div class="wrap">' + journey({ large: true, active: CURRENT }) +
      '<div class="ycards">' + Y.map(function (y, i) {
        var st = y.status || "upcoming";
        return '<a class="ycard ' + esc(st) + '" href="' + href("years/" + y.id) + '" data-reveal style="--d:' + (i % 3) + '">' +
          '<div class="ycard-top"><span class="mono yidx">' + pad(i) + "</span>" + ybadge(y) + "</div>" +
          "<h3>" + esc(y.label) + '</h3><p class="mono ydates">' + esc(y.dates || "") + "</p>" +
          '<p class="ysum">' + rich(y.projects.length ? (y.intro || "") : (y.upcoming || y.intro || "Not started yet.")) + "</p>" +
          (y.projects.length ? '<ul class="ylist">' + y.projects.map(function (p) {
            return '<li><span class="pdot ' + esc(p.status) + '"></span>' + esc(p.title) + "</li>";
          }).join("") + "</ul>" : "") +
          '<span class="card-more">' + (y.projects.length ? "Open " + esc(y.label) : "See plans") + " " + arrow() + "</span></a>";
      }).join("") + "</div></div>";
  }

  function pageYear(y) {
    var i = Y.indexOf(y);
    var prev = Y[i - 1], next = Y[i + 1];
    var feat = y.projects.filter(function (p) { return p.featured; });
    var rest = y.projects.filter(function (p) { return !p.featured; });
    var certs = (S.certifications || []).map(function (c, k) { c._i = k; return c; }).filter(function (c) { return c.year === y.id; });
    var empty = !y.projects.length;
    return '<div class="wrap page-head">' +
        '<a class="back mono" href="#/years" data-reveal>← All years</a>' +
        '<div class="ph-meta" data-reveal style="--d:1">' + ybadge(y) + '<span class="mono idx">' + esc(y.dates || "") + "</span></div>" +
        '<h1 data-reveal style="--d:1">' + esc(y.label) + "</h1>" +
        (y.intro ? '<p class="lede" data-reveal style="--d:2">' + rich(y.intro) + "</p>" : "") +
        yearSwitch(y) +
      "</div>" +
      (empty ?
        '<div class="wrap"><div class="empty-year" data-reveal>' +
          '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M10 70h100" class="g"/><path d="M60 14c7 7 9 16 9 25v12H51V39c0-9 2-18 9-25z"/><path d="M51 43l-7 10h7M69 43l7 10h-7M56 53h8l-4 8z"/></svg>' +
          '<p class="mono">Pre-launch</p><h2>' + rich(y.upcoming || "I haven't started this year yet.") + "</h2>" +
          (CURRENT && CURRENT !== y ? '<a class="btn" href="' + href("years/" + CURRENT.id) + '">See ' + esc(CURRENT.label) + " " + arrow() + "</a>" : "") +
        "</div></div>" :
        (y.plan ? '<section class="block first"><div class="wrap">' + planBlock(y, "01") + "</div></section>" : "") +
        '<section class="block' + (y.plan ? "" : " first") + '"><div class="wrap">' + sectionHead(y.plan ? "02" : "01", "Projects", "") +
          '<div class="grid">' + feat.map(function (p) { return card(p, { big: true }); }).join("") +
          rest.map(function (p) { return card(p, { index: y.projects.indexOf(p) + 1 }); }).join("") + "</div>" +
        "</div></section>") +
      (certs.length ? '<section class="block"><div class="wrap">' + sectionHead(y.plan ? "03" : "02", "Certifications this year", "") +
        '<ol class="certs compact">' + certs.map(certItem).join("") + "</ol></div></section>" : "") +
      '<nav class="wrap pager years-pager" aria-label="Other years">' +
        (prev ? '<a href="' + href("years/" + prev.id) + '" class="prev"><span class="mono">← Previous year</span><b>' + esc(prev.label) + "</b></a>" : "<span></span>") +
        (next ? '<a href="' + href("years/" + next.id) + '" class="next"><span class="mono">Next year →</span><b>' + esc(next.label) + "</b></a>" : "<span></span>") +
      "</nav>";
  }

  function pageProjects() {
    var c = counts(P);
    var withProjects = Y.filter(function (y) { return y.projects.length; });
    var sf = [["all", "All", P.length]].concat(Object.keys(STATUS).filter(function (k) { return c[k]; }).map(function (k) { return [k, STATUS[k].label, c[k]]; }));
    var yf = withProjects.length > 1 ? [["all", "All years", P.length]].concat(withProjects.map(function (y) { return [y.id, y.short || y.label, y.projects.length]; })) : [];
    function chips(list, attr, label) {
      return '<div class="filters" role="group" aria-label="' + label + '">' + list.map(function (f, i) {
        return '<button type="button" class="chip" ' + attr + '="' + f[0] + '" aria-pressed="' + (i === 0) + '">' + esc(f[1]) + ' <span class="mono">' + f[2] + "</span></button>";
      }).join("") + "</div>";
    }
    return '<div class="wrap page-head">' +
        '<p class="eyebrow mono" data-reveal>Projects</p>' +
        '<h1 data-reveal style="--d:1">' + plural(P.length, "project", "projects") + (withProjects.length > 1 ? ", " + withProjects.length + " years." : ".") + "</h1>" +
        '<p class="lede" data-reveal style="--d:2">' + rich(S.projectsIntro) + "</p>" +
        '<div class="filter-rows" data-reveal style="--d:3">' + (yf.length ? chips(yf, "data-yfilter", "Filter by year") : "") + chips(sf, "data-filter", "Filter by status") + "</div>" +
      "</div>" +
      '<div class="wrap" id="projectGroups">' + withProjects.slice().reverse().map(function (y) {
        var feat = y.projects.filter(function (p) { return p.featured; });
        var rest = y.projects.filter(function (p) { return !p.featured; });
        return '<section class="ygroup" data-group="' + esc(y.id) + '">' +
          '<header class="ygroup-head" data-reveal><h2>' + esc(y.label) + '</h2><span class="mono">' + esc(y.dates || "") + "</span>" +
            '<a class="mono" href="' + href("years/" + y.id) + '">Year page →</a></header>' +
          '<div class="grid">' + feat.map(function (p) { return card(p, { big: true }); }).join("") +
          rest.map(function (p) { return card(p, { index: y.projects.indexOf(p) + 1 }); }).join("") + "</div></section>";
      }).join("") + (P.length ? "" : '<p class="lede">No projects yet.</p>') + "</div>";
  }

  function pageProject(p) {
    var yr = p._year, list = yr.projects;
    var i = list.indexOf(p);
    var prev = list.length > 1 ? list[(i - 1 + list.length) % list.length] : null;
    var next = list.length > 1 ? list[(i + 1) % list.length] : null;
    var facts = (p.facts || []).slice();
    var at = Math.min(2, facts.length);
    facts.splice(at, 0, ["Status", statusOf(p.status).label]);
    var done = Math.max(0, Math.min((p.stages || []).length, +p.stagesDone || 0));
    var total = (p.stages || []).length;

    var sections = [];
    function add(id, title, html) { if (html) sections.push({ id: id, title: title, html: html }); }

    if (p.viewer) add("model", "Interactive 3D model",
      '<div class="viewer-embed"><iframe src="' + esc(typeof p.viewer === "string" ? p.viewer : "projects/rocket-viewer/") + '?embed" title="Interactive 3D model" loading="lazy" allowfullscreen></iframe></div>' +
      '<p class="viewer-note"><a href="' + esc(typeof p.viewer === "string" ? p.viewer : "projects/rocket-viewer/") + '" target="_blank" rel="noopener">Open the 3D viewer full screen ↗</a><span class="mono">Drag to orbit · scroll to zoom · click a part · Space to launch</span></p>');
    add("overview", "Overview", paras(p.overview));
    add("goals", "What it has to achieve", p.goals && p.goals.length ? '<ul class="goals">' + p.goals.map(function (g) { return "<li>" + rich(g) + "</li>"; }).join("") + "</ul>" : "");
    add("progress", "Progress", total ?
      '<div class="progress-head"><span class="mono">' + done + " / " + total + " stages complete</span>" +
        '<span class="meter"><i style="width:' + (total ? (done / total) * 100 : 0) + '%"></i></span></div>' +
      '<ol class="stages">' + p.stages.map(function (s, k) {
        var state = k < done ? "done" : k === done ? "next" : "";
        return '<li class="' + state + '"><span class="n mono">' + pad(k + 1) + "</span><span>" + rich(s) + "</span>" + (state === "next" && p.status !== "planned" ? '<em class="mono">Current</em>' : "") + "</li>";
      }).join("") + "</ol>" : "");
    add("results", "Results", p.results && p.results.length ?
      '<div class="table-wrap"><table><thead><tr><th>Measure</th><th>Target</th><th>Achieved</th></tr></thead><tbody>' +
      p.results.map(function (r) {
        var empty = isEmpty(r.achieved);
        return "<tr><td>" + rich(r.measure) + '</td><td class="mono">' + rich(r.target) + "</td><td>" +
          (empty ? '<span class="na' + todo() + '">N/A</span>' : '<span class="mono got">' + rich(r.achieved) + "</span>") + "</td></tr>";
      }).join("") + "</tbody></table></div>" : "");
    add("decisions", "Key design decisions", paras(p.decisions));
    add("problems", "Problems and how I solved them", paras(p.problems));
    add("learned", "What I learned and what I'd do differently", paras(p.learned));
    add("gallery", "Gallery", p.gallery && p.gallery.length ? '<div class="gallery">' + p.gallery.map(function (g, k) {
      return '<figure data-reveal style="--d:' + k + '">' + (g.src ? '<button type="button" class="zoom" data-zoom="' + esc(g.src) + '" data-caption="' + esc(g.caption || "") + '">' + image(g.src, g.caption || p.title) + "</button>" :
        placeholderArt("Photo / screenshot", "assets/img/" + p.id + "/" + (k + 1) + ".jpg")) + "<figcaption>" + rich(g.caption) + "</figcaption></figure>";
    }).join("") + "</div>" : "");

    var buttons = (p.github ? '<a class="btn primary" href="' + esc(p.github) + '" target="_blank" rel="noopener">View code on GitHub ↗</a>' : "") +
      (p.links || []).map(function (l) { return '<a class="btn" href="' + esc(l.url) + '"' + ext(l.url) + ">" + esc(l.label) + "</a>"; }).join("");

    // more projects: rest of this year first, then the most recent other years
    var others = [];
    for (var k = 1; k < list.length && others.length < 3; k++) others.push(list[(i + k) % list.length]);
    for (var j = P.length - 1; j >= 0 && others.length < 3; j--) if (P[j]._year !== yr) others.push(P[j]);

    return '<article class="project">' +
      '<header class="wrap project-head">' +
        '<nav class="crumbs mono" data-reveal><a href="#/projects">Projects</a><span>/</span><a href="' + href("years/" + yr.id) + '">' + esc(yr.label) + "</a></nav>" +
        '<div class="ph-meta" data-reveal style="--d:1">' + badge(p.status) + '<span class="mono idx">' + esc(yr.short || yr.label) + " · Project " + pad(i + 1) + " / " + pad(list.length) + "</span></div>" +
        '<h1 data-reveal style="--d:2">' + esc(p.title) + "</h1>" +
        '<p class="lede" data-reveal style="--d:3">' + rich(p.summary) + "</p>" +
        (buttons ? '<div class="links-row" data-reveal style="--d:4">' + buttons + "</div>" : "") +
      "</header>" +
      '<div class="wrap"><div class="hero-img" data-reveal>' + image(p.hero, "Add a main photo, render or plot", "assets/img/" + p.id + "/hero.jpg") + "</div>" +
      '<dl class="facts" data-reveal>' + facts.map(function (f) {
        return "<div><dt>" + esc(f[0]) + "</dt><dd>" + (f[0] === "Status" ? badge(p.status) : rich(f[1])) + "</dd></div>";
      }).join("") + "</dl></div>" +
      '<div class="wrap project-body">' +
        '<aside class="rail" aria-label="On this page"><p class="mono rail-title">On this page</p><ol>' + sections.map(function (s, k) {
          return '<li><button type="button" data-goto="' + s.id + '"><span class="mono">' + pad(k + 1) + "</span>" + esc(s.title) + "</button></li>";
        }).join("") + "</ol></aside>" +
        '<div class="sections">' + sections.map(function (s, k) {
          return '<section class="psec" id="sec-' + s.id + '" data-sec="' + s.id + '"><h2 data-reveal><span class="mono">' + pad(k + 1) + "</span>" + esc(s.title) + "</h2>" +
            '<div data-reveal style="--d:1">' + s.html + "</div></section>";
        }).join("") + "</div>" +
      "</div>" +
      (prev ? '<nav class="wrap pager" aria-label="More projects from ' + esc(yr.label) + '">' +
        '<a href="' + href("projects/" + prev.id) + '" class="prev"><span class="mono">← Previous · ' + esc(yr.short || yr.label) + "</span><b>" + esc(prev.title) + "</b></a>" +
        '<a href="' + href("projects/" + next.id) + '" class="next"><span class="mono">Next · ' + esc(yr.short || yr.label) + " →</span><b>" + esc(next.title) + "</b></a>" +
      "</nav>" : "") +
      (others.length ? '<section class="wrap block more-projects"><header class="sec-head"><h2>More projects</h2></header><div class="grid three">' + others.map(function (o) { return card(o, { showYear: o._year !== yr }); }).join("") + "</div></section>" : "") +
    "</article>";
  }

  function certItem(x) {
    var pr = project(x.project);
    var i = x._i;
    return '<li class="cert" data-reveal style="--d:' + (i % 4) + '" id="cert-' + i + '">' +
      '<span class="n mono">' + pad(i + 1) + "</span>" +
      '<div class="cert-main"><h3>' + rich(x.name) + "</h3><p>" + esc(x.provider) +
        (pr ? ' · applied in <a href="' + href("projects/" + pr.id) + '">' + esc(pr.title) + "</a>" : "") + "</p></div>" +
      '<div class="cert-side">' + badge(x.status) + '<span class="mono date">' + esc(x.date) + "</span>" +
        (x.link ? '<a class="cred" href="' + esc(x.link) + '" target="_blank" rel="noopener">Credential ↗</a>' : '<span class="cred none' + todo() + '">Credential link</span>') +
      "</div></li>";
  }

  function pageCerts() {
    var list = (S.certifications || []).map(function (c, k) { c._i = k; return c; });
    var c = counts(list);
    var seg = ["complete", "in-progress", "planned"].map(function (k) { return '<i class="' + k + '" style="flex:' + c[k] + '"></i>'; }).join("");
    // group by year (newest first); certificates without a known year go last
    var groups = Y.slice().reverse().map(function (y) { return { y: y, items: list.filter(function (x) { return x.year === y.id; }) }; })
      .filter(function (g) { return g.items.length; });
    var other = list.filter(function (x) { return !year(x.year); });
    if (other.length) groups.push({ y: null, items: other });
    var grouped = groups.length > 1;
    return '<div class="wrap page-head">' +
        '<p class="eyebrow mono" data-reveal>Certifications</p>' +
        '<h1 data-reveal style="--d:1">Certifications</h1>' +
        '<p class="lede" data-reveal style="--d:2">' + rich(S.certificationsIntro) + "</p>" +
        '<div class="cert-meter" data-reveal style="--d:3"><div class="segs">' + seg + '</div><div class="legend mono">' +
          ["complete", "in-progress", "planned"].map(function (k) { return '<span><i class="' + k + '"></i>' + c[k] + " " + statusOf(k).label.toLowerCase() + "</span>"; }).join("") +
        "</div></div>" +
      "</div>" +
      '<div class="wrap">' + groups.map(function (g) {
        return (grouped ? '<header class="ygroup-head" data-reveal><h2>' + (g.y ? esc(g.y.label) : "Other") + "</h2>" + (g.y ? '<span class="mono">' + esc(g.y.dates || "") + "</span>" : "") + "</header>" : "") +
          '<ol class="certs">' + g.items.map(certItem).join("") + "</ol>";
      }).join("") +
      '<header class="sec-head" data-reveal><span class="sec-num mono">Edu</span><h2>Education</h2></header>' +
      '<ol class="certs">' + (S.education || []).map(function (e) {
        return '<li class="cert edu" data-reveal><span class="n mono">◆</span><div class="cert-main"><h3>' + rich(e.title) + "</h3><p>" + esc(e.place) + '</p></div><div class="cert-side"><span class="mono date">' + esc(e.dates) + "</span></div></li>";
      }).join("") + "</ol></div>";
  }

  function pageAbout() {
    var a = S.about || {}, m = (CURRENT && CURRENT.plan) || {};
    return '<div class="wrap page-head narrow">' +
        '<p class="eyebrow mono" data-reveal>About</p>' +
        '<h1 data-reveal style="--d:1">' + esc(S.name) + "</h1>" +
        '<p class="lede" data-reveal style="--d:2">' + esc(S.role) + "</p>" +
      "</div>" +
      '<div class="wrap narrow prose">' +
        '<div data-reveal>' + paras(a.paragraphs) + "</div>" +
        (m.intro ? '<h2 data-reveal>' + esc(m.title || "How the projects fit together") + "</h2>" + '<div data-reveal>' + paras(m.intro) + "</div>" : "") +
        '<h2 data-reveal>Achievements</h2>' +
        '<ul class="achievements" data-reveal>' + (a.achievements || []).map(function (x) { return "<li>" + rich(x) + "</li>"; }).join("") + "</ul>" +
        '<h2 data-reveal>Contact</h2>' +
        '<p data-reveal>' + rich(a.contactText) + "</p>" + contactPanel() +
      "</div>";
  }

  function pageNotFound() {
    return '<div class="wrap page-head narrow"><p class="eyebrow mono">Error 404 · off-nominal</p><h1>Page not found</h1>' +
      '<p class="lede">That page doesn\'t exist. <a href="#/">Go to the home page</a>.</p></div>';
  }

  /* ------------------------------------------------------------ hero drawing */
  function trajectorySVG(t) {
    var ev = t.events || [];
    var max = +t.max > 0 ? +t.max : 500;
    var tick = function (v) { return Math.round(v).toLocaleString("en-GB"); };
    return '<svg class="traj" viewBox="0 0 560 360" role="img" aria-label="Planned flight profile: launch, burnout, apogee, parachute descent, landing">' +
      '<g class="axis"><path d="M40 320H530"/><path d="M40 320V40"/>' +
        '<path class="tick" d="M36 320h8M36 180h8M36 60h8"/>' +
        '<text x="30" y="324" text-anchor="end">0</text><text x="30" y="184" text-anchor="end">' + tick(max / 2) + '</text><text x="30" y="64" text-anchor="end">' + tick(max) + '</text>' +
        '<text x="44" y="30">ALT m</text><text x="530" y="340" text-anchor="end">TIME</text>' +
        '<path class="ref" d="M40 60H530"/></g>' +
      '<path class="ascent" id="trajAscent" d="M70 320 C 92 300 128 210 170 150 S 250 60 300 60"/>' +
      '<path class="descent" id="trajDescent" d="M300 60 C 330 60 350 80 368 110 L 500 320"/>' +
      '<g class="events">' +
        evt(70, 320, ev[0] || "Ignition", "T+0", 0, 18) +
        evt(170, 150, ev[1] || "Burnout", "", 1, 4, "end") +
        '<g class="ev apo" style="--e:2"><circle cx="300" cy="60" r="5"/><circle class="ring" cx="300" cy="60" r="5"/><text x="300" y="42" text-anchor="middle">' + esc(t.apogee || "Apogee") + "</text></g>" +
        evt(368, 110, ev[2] || "Parachute", "", 3, 18) +
        evt(500, 320, ev[3] || "Landing", "", 4, -12, "end") +
      "</g>" +
      '<circle class="craft" id="trajCraft" r="4" cx="70" cy="320"/>' +
    "</svg>";
  }
  function evt(x, y, name, sub, i, dy, anchor) {
    var tx = anchor === "end" ? x - 10 : x + 10;
    return '<g class="ev" style="--e:' + i + '"><circle cx="' + x + '" cy="' + y + '" r="3.5"/><text x="' + tx + '" y="' + (y + dy) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + '>' + esc(name) + (sub ? ' <tspan class="sub">' + esc(sub) + "</tspan>" : "") + "</text></g>";
  }
  function flyCraft() {
    var a = document.getElementById("trajAscent"), d = document.getElementById("trajDescent"), c = document.getElementById("trajCraft");
    if (!a || !d || !c || !a.getTotalLength) return;
    if (reduceMotion) { var p0 = a.getPointAtLength(a.getTotalLength()); c.setAttribute("cx", p0.x); c.setAttribute("cy", p0.y); return; }
    var la = a.getTotalLength(), ld = d.getTotalLength(), t0 = null, delay = 600, durA = 1900, pause = 500, durD = 2300;
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    function step(ts) {
      if (!c.isConnected) return;
      if (t0 === null) t0 = ts;
      var t = ts - t0 - delay, pt;
      if (t < 0) pt = a.getPointAtLength(0);
      else if (t < durA) pt = a.getPointAtLength(la * ease(t / durA));
      else if (t < durA + pause) pt = a.getPointAtLength(la);
      else if (t < durA + pause + durD) pt = d.getPointAtLength(ld * ((t - durA - pause) / durD));
      else { pt = d.getPointAtLength(ld); c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y); c.classList.add("landed"); return; }
      c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y);
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------ router */
  var current = null;

  function parse() {
    var h = location.hash || "";
    if (h === "#projects") return { name: "projects" };          // old links: index.html#projects
    if (h === "#about") return { name: "about" };
    var path = h.replace(/^#\/?/, "").replace(/\/+$/, "");
    if (!path) return { name: "home" };
    var parts = path.split("/");
    if (parts[0] === "projects" && parts[1]) {
      var p = project(decodeURIComponent(parts[1]));
      return p ? { name: "project", project: p } : { name: "404" };
    }
    if (parts[0] === "years" && parts[1]) {
      var y = year(decodeURIComponent(parts[1]));
      return y ? { name: "year", year: y } : { name: "404" };
    }
    if (["years", "projects", "certifications", "about"].indexOf(parts[0]) >= 0) return { name: parts[0] };
    return { name: "404" };
  }

  function titleFor(r) {
    var n = S.name || "";
    if (r.name === "home") return n + " | Engineering portfolio";
    if (r.name === "project") return r.project.title + " | " + n;
    if (r.name === "year") return r.year.label + " | " + n;
    if (r.name === "404") return "Not found | " + n;
    return r.name.charAt(0).toUpperCase() + r.name.slice(1) + " | " + n;
  }

  function render(r) {
    var html = r.name === "home" ? pageHome() : r.name === "projects" ? pageProjects() : r.name === "project" ? pageProject(r.project) :
      r.name === "years" ? pageYears() : r.name === "year" ? pageYear(r.year) :
      r.name === "certifications" ? pageCerts() : r.name === "about" ? pageAbout() : pageNotFound();
    main.innerHTML = html;
    main.setAttribute("data-page", r.name);
    document.title = titleFor(r);
    setMeta(r.name === "project" ? r.project.summary : r.name === "year" && r.year.intro ? r.year.intro : S.description);
    window.scrollTo(0, 0);
    current = r;
    afterRender(r);
  }

  function navigate(first) {
    var r = parse();
    closeMenu();
    closePalette();
    var key = routeKey(r);
    if (!first && current && key === routeKey(current)) return;
    var forward = !current || order(r) >= order(current);
    root.dataset.dir = forward ? "fwd" : "back";
    if (first || reduceMotion) { render(r); setActive(r, !first); return; }
    setActive(r, true);
    if (document.startViewTransition) {
      document.startViewTransition(function () { render(r); });
    } else {
      main.classList.add("leaving");
      setTimeout(function () { render(r); main.classList.remove("leaving"); main.classList.add("entering");
        requestAnimationFrame(function () { requestAnimationFrame(function () { main.classList.remove("entering"); }); }); }, 260);
    }
  }
  function routeKey(r) { return r.name + (r.project ? ":" + r.project.id : "") + (r.year ? ":" + r.year.id : ""); }
  function order(r) {
    var base = { home: 0, years: 1, year: 2, projects: 3, project: 4, certifications: 5, about: 6, "404": 7 }[r.name];
    if (r.name === "year") base += Y.indexOf(r.year) / 100;
    return base;
  }

  function setMeta(desc) {
    var m = document.querySelector('meta[name="description"]');
    if (m && desc) m.setAttribute("content", String(desc).replace(/<[^>]+>/g, ""));
  }

  function setActive(r, animate) {
    var name = r.name === "project" ? "projects" : r.name === "year" ? "years" : r.name;
    var links = document.querySelectorAll("#navList a");
    var active = null;
    for (var i = 0; i < links.length; i++) {
      var on = links[i].getAttribute("data-route") === name;
      if (on) { links[i].setAttribute("aria-current", "page"); active = links[i]; } else links[i].removeAttribute("aria-current");
    }
    var menuLinks = document.querySelectorAll("#menuList a");
    for (var j = 0; j < menuLinks.length; j++) {
      var mr = menuLinks[j].getAttribute("href").replace("#/", "") || "home";
      if (mr === name) menuLinks[j].setAttribute("aria-current", "page"); else menuLinks[j].removeAttribute("aria-current");
    }
    moveInk(active, animate);
  }
  function moveInk(a, animate) {
    var ink = document.getElementById("navInk");
    if (!ink) return;
    if (!a) { ink.style.opacity = "0"; return; }
    var nav = ink.parentElement.getBoundingClientRect(), b = a.getBoundingClientRect();
    if (!animate) ink.classList.add("still");
    ink.style.opacity = "1";
    ink.style.width = b.width + "px";
    ink.style.transform = "translateX(" + (b.left - nav.left) + "px)";
    if (!animate) requestAnimationFrame(function () { ink.classList.remove("still"); });
  }

  /* ------------------------------------------------------------ after each render */
  var revealObserver = null, spyObserver = null;

  function afterRender(r) {
    // reveal on scroll
    if (revealObserver) revealObserver.disconnect();
    var els = main.querySelectorAll("[data-reveal]");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      for (var i = 0; i < els.length; i++) els[i].classList.add("in");
    } else {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); revealObserver.unobserve(e.target); } });
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
      for (var k = 0; k < els.length; k++) revealObserver.observe(els[k]);
    }

    if (storyCleanup) { storyCleanup(); storyCleanup = null; }
    if (r.name === "home") { storyCleanup = bindStory(); bindHeroVideo(); whenVisible(main.querySelector(".profile .hero-art"), flyCraft); }
    if (r.name === "projects") bindFilters();
    if (r.name === "year" || r.name === "years") { var a = main.querySelector('.year-switch [aria-current]'); if (a && a.scrollIntoView) a.scrollIntoView({ block: "nearest", inline: "center" }); }
    if (r.name === "project") bindRail();
    bindCopy();
    bindZoom();
    syncFrames();
    if (TODO) markTodo();
  }

  /* ------------------------------------------------------------ home: video hero + scroll story */
  var storyCleanup = null;

  function whenVisible(el, fn) {
    if (!el) return;
    if (!("IntersectionObserver" in window)) { fn(); return; }
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); fn(); }
    }, { threshold: 0.25 });
    io.observe(el);
  }

  function bindHeroVideo() {
    var v = main.querySelector(".vhero-video");
    if (!v) return;
    var hero = v.closest(".vhero");
    function ready() { hero.classList.add("video-on"); }
    if (v.readyState >= 2) ready(); else v.addEventListener("loadeddata", ready, { once: true });
    if (reduceMotion) { v.removeAttribute("autoplay"); v.pause(); return; }
    var p = v.play && v.play();
    if (p && p.catch) p.catch(function () {});
    // pause the video while it is off screen, to save battery
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) {
        if (!v.isConnected) return;
        if (e[0].isIntersecting) { var q = v.play(); if (q && q.catch) q.catch(function () {}); } else v.pause();
      }).observe(hero);
    }
  }

  function bindStory() {
    var cue = main.querySelector("[data-scroll-to]");
    if (cue) cue.addEventListener("click", function () {
      var t = document.getElementById(cue.getAttribute("data-scroll-to"));
      if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY, behavior: reduceMotion ? "auto" : "smooth" });
    });

    var sec = main.querySelector(".story");
    var st = S.story;
    if (!sec || !st) return null;
    var canvas = sec.querySelector(".story-canvas"), ctx = canvas.getContext("2d");
    var chapters = sec.querySelectorAll(".chapter"), ticks = sec.querySelectorAll(".story-ticks li");
    var N = +st.frameCount || 0;
    var small = Math.min(window.innerWidth, 1400) * Math.min(window.devicePixelRatio || 1, 2) < 1000;
    var base = (small && st.framesSmall) || st.frames;
    var frames = new Array(N), loaded = new Array(N), started = false, alive = true;
    var want = reduceMotion ? N - 1 : 0, drawn = -1, chap = 0, raf = 0;
    // the source frames have empty space above and below the rocket: crop it
    var CROP_TOP = 0.1, CROP_BOTTOM = 0.06;

    function src(i) { var k = String(i + 1); while (k.length < 3) k = "0" + k; return base + k + ".webp"; }
    function load(i) {
      if (frames[i]) return;
      var img = new Image();
      img.decoding = "async";
      img.onload = function () { loaded[i] = true; if (alive) schedule(); };
      img.src = src(i);
      frames[i] = img;
    }
    function startLoading() {
      if (started) return; started = true;
      load(want); load(0); load(N - 1);
      // coarse pass first (every 8th frame), then fill in, so scrubbing works early
      [8, 4, 2, 1].forEach(function (step, pass) {
        setTimeout(function () { if (!alive) return; for (var i = 0; i < N; i += step) load(i); }, pass * 250);
      });
    }
    function nearest(i) {
      for (var d = 0; d < N; d++) {
        if (i - d >= 0 && loaded[i - d]) return i - d;
        if (i + d < N && loaded[i + d]) return i + d;
      }
      return -1;
    }
    var ASPECT = 16 / 9 / (1 - CROP_TOP - CROP_BOTTOM);   // width / height of the cropped frame
    var box = canvas.parentNode;
    // the canvas is sized to the picture itself, so the fade lands on the picture's own edges
    function size() {
      var r = box.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.min(r.width, r.height * ASPECT), h = w / ASPECT;
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; drawn = -1; }
    }
    function draw() {
      raf = 0;
      if (!alive) return;
      var i = nearest(want);
      if (i >= 0 && i !== drawn) {
        var img = frames[i], iw = img.naturalWidth, ih = img.naturalHeight;
        var sy = ih * CROP_TOP, sh = ih * (1 - CROP_TOP - CROP_BOTTOM);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, sy, iw, sh, 0, 0, canvas.width, canvas.height);
        drawn = i;
      }
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(draw); }
    function setChapter(c) {
      if (c === chap) return;
      chap = c;
      for (var k = 0; k < chapters.length; k++) {
        chapters[k].classList.toggle("on", k === c);
        chapters[k].classList.toggle("past", k < c);
        if (ticks[k]) ticks[k].classList.toggle("on", k <= c);
      }
    }
    function onScroll() {
      if (reduceMotion) return;
      var r = sec.getBoundingClientRect(), run = sec.offsetHeight - window.innerHeight;
      if (r.top < window.innerHeight * 2.5) startLoading();
      var p = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 0;
      // the parts finish separating at 85% of the way through, then hold
      want = Math.min(N - 1, Math.round(Math.min(1, p / 0.85) * (N - 1)));
      setChapter(Math.min(chapters.length - 1, Math.floor(p * chapters.length)));
      schedule();
    }
    function onResize() { size(); schedule(); onScroll(); }

    if (reduceMotion) sec.classList.add("still");
    size();
    if (reduceMotion) { startLoading(); }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    onScroll();
    if (!started && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); startLoading(); } }, { rootMargin: "100% 0px" });
      io.observe(sec);
    } else startLoading();

    return function () {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }

  function bindFilters() {
    var state = { status: "all", year: "all" };
    var cards = main.querySelectorAll("#projectGroups .card");
    var groups = main.querySelectorAll("#projectGroups .ygroup");
    function apply() {
      Array.prototype.forEach.call(cards, function (c) {
        var show = (state.status === "all" || c.getAttribute("data-status") === state.status) &&
                   (state.year === "all" || c.getAttribute("data-year") === state.year);
        if (show) { c.hidden = false; requestAnimationFrame(function () { c.classList.remove("filtered"); }); }
        else { c.classList.add("filtered"); setTimeout(function () { if (c.classList.contains("filtered")) c.hidden = true; }, 320); }
      });
      setTimeout(function () {
        Array.prototype.forEach.call(groups, function (g) {
          g.hidden = !g.querySelector(".card:not([hidden])");
        });
      }, 330);
      Array.prototype.forEach.call(groups, function (g) { if (g.querySelector(".card:not(.filtered)")) g.hidden = false; });
    }
    function bind(attr, key) {
      var chips = main.querySelectorAll("[" + attr + "]");
      Array.prototype.forEach.call(chips, function (chip) {
        chip.addEventListener("click", function () {
          state[key] = chip.getAttribute(attr);
          Array.prototype.forEach.call(chips, function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
          apply();
        });
      });
    }
    bind("data-filter", "status");
    bind("data-yfilter", "year");
  }

  function bindRail() {
    var btns = main.querySelectorAll("[data-goto]");
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener("click", function () {
        var t = document.getElementById("sec-" + b.getAttribute("data-goto"));
        if (t) t.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      });
    });
    if (spyObserver) spyObserver.disconnect();
    if (!("IntersectionObserver" in window)) return;
    var secs = main.querySelectorAll("[data-sec]");
    spyObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = e.target.getAttribute("data-sec");
        Array.prototype.forEach.call(btns, function (b) { b.classList.toggle("on", b.getAttribute("data-goto") === id); });
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    Array.prototype.forEach.call(secs, function (s) { spyObserver.observe(s); });
  }

  function bindCopy() {
    Array.prototype.forEach.call(main.querySelectorAll("[data-copy]"), function (b) {
      b.addEventListener("click", function () { copy(b.getAttribute("data-copy")); });
    });
  }
  function copy(text) {
    function ok() { toast("Copied " + text); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
    function fallback() {
      var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); ok(); } catch (e) { toast(text); }
      t.remove();
    }
  }
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }

  function bindZoom() {
    Array.prototype.forEach.call(main.querySelectorAll("[data-zoom]"), function (b) {
      b.addEventListener("click", function () {
        var lb = document.getElementById("lightbox");
        lb.querySelector("img").src = b.getAttribute("data-zoom");
        lb.querySelector("p").textContent = b.getAttribute("data-caption");
        lb.hidden = false;
        requestAnimationFrame(function () { lb.classList.add("on"); });
      });
    });
  }
  document.getElementById("lightbox").addEventListener("click", function () {
    var lb = this; lb.classList.remove("on"); setTimeout(function () { lb.hidden = true; }, 300);
  });

  function markTodo() {
    var n = main.querySelectorAll(".todo").length;
    var chip = document.getElementById("todoChip");
    if (!chip) {
      chip = document.createElement("button");
      chip.id = "todoChip"; chip.type = "button"; chip.className = "todo-chip mono";
      document.body.appendChild(chip);
      chip.addEventListener("click", function () {
        var all = main.querySelectorAll(".todo");
        if (!all.length) return;
        chip._i = ((chip._i || -1) + 1) % all.length;
        all[chip._i].scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
    chip._i = -1;
    chip.textContent = n ? n + " to fill in on this page · next ↓" : "Nothing left to fill in on this page";
  }

  /* ------------------------------------------------------------ theme */
  function setTheme(t) {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem("theme", t); } catch (e) { /* storage blocked */ }
    var b = document.getElementById("themeBtn"), next = t === "dark" ? "light" : "dark";
    b.setAttribute("aria-label", "Switch to " + next + " mode"); b.title = "Switch to " + next + " mode";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "dark" ? "#07090d" : "#f4f3ef");
    syncFrames();
  }
  function toggleTheme() {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    if (document.startViewTransition && !reduceMotion) {
      root.classList.add("theme-swap");
      var vt = document.startViewTransition(function () { setTheme(next); });
      vt.finished.then(function () { root.classList.remove("theme-swap"); }, function () { root.classList.remove("theme-swap"); });
    } else setTheme(next);
  }
  function syncFrames() {
    var t = root.getAttribute("data-theme");
    Array.prototype.forEach.call(document.querySelectorAll("iframe"), function (f) {
      try { f.contentWindow.postMessage({ type: "theme", theme: t }, "*"); } catch (e) { /* not loaded yet */ }
      if (!f._themeBound) { f._themeBound = true; f.addEventListener("load", function () { syncFrames(); }); }
    });
  }

  /* ------------------------------------------------------------ mobile menu */
  var menu = document.getElementById("menu"), menuBtn = document.getElementById("menuBtn");
  function openMenu() {
    menu.hidden = false; menuBtn.setAttribute("aria-expanded", "true"); root.classList.add("menu-open");
    requestAnimationFrame(function () { menu.classList.add("on"); });
  }
  function closeMenu() {
    if (menu.hidden) return;
    menu.classList.remove("on"); menuBtn.setAttribute("aria-expanded", "false"); root.classList.remove("menu-open");
    setTimeout(function () { if (!menu.classList.contains("on")) menu.hidden = true; }, 420);
  }
  menuBtn.addEventListener("click", function () { menu.hidden ? openMenu() : closeMenu(); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });

  /* ------------------------------------------------------------ command palette */
  var pal = document.getElementById("palette"), palInput = document.getElementById("paletteInput"), palList = document.getElementById("paletteList");
  var palItems = [], palSel = 0;

  function paletteEntries() {
    var e = [
      { group: "Pages", label: "Home", hint: "Overview, journey and current year", go: "#/" },
      { group: "Pages", label: "Years", hint: Y.map(function (y) { return y.short || y.label; }).join(" → "), go: "#/years" },
      { group: "Pages", label: "Projects", hint: plural(P.length, "project", "projects"), go: "#/projects" },
      { group: "Pages", label: "Certifications", hint: "Courses, exams and education", go: "#/certifications" },
      { group: "Pages", label: "About", hint: "Background, achievements and contact", go: "#/about" }
    ];
    Y.forEach(function (y) { e.push({ group: "Years", label: y.label, hint: (y.dates || "") + " · " + yearCount(y), status: (YSTATUS[y.status] || YSTATUS.upcoming).cls, go: "#/years/" + y.id }); });
    P.slice().reverse().forEach(function (p) { e.push({ group: "Projects", label: p.title, hint: (p._year.short || p._year.label) + " · " + (p.tools || ""), status: p.status, go: "#/projects/" + p.id }); });
    if (P.some(function (p) { return p.viewer; })) e.push({ group: "Projects", label: "Interactive 3D rocket", hint: "Full-screen viewer", run: function () { window.open("projects/rocket-viewer/", "_blank", "noopener"); } });
    (S.certifications || []).forEach(function (c, i) { e.push({ group: "Certifications", label: c.name, hint: c.provider, status: c.status, go: "#/certifications", cert: i }); });
    if (S.cv) e.push({ group: "Actions", label: "Download CV", hint: "PDF", run: function () { window.open(S.cv, "_blank", "noopener"); } });
    if (S.email) {
      e.push({ group: "Actions", label: "Email me", hint: S.email, run: function () { location.href = "mailto:" + S.email; } });
      e.push({ group: "Actions", label: "Copy email address", hint: S.email, run: function () { copy(S.email); } });
    }
    if (S.linkedin) e.push({ group: "Actions", label: "LinkedIn", hint: "Open profile", run: function () { window.open(S.linkedin, "_blank", "noopener"); } });
    if (S.github) e.push({ group: "Actions", label: "GitHub", hint: "Open profile", run: function () { window.open(S.github, "_blank", "noopener"); } });
    e.push({ group: "Actions", label: "Switch light / dark theme", hint: "", run: toggleTheme });
    return e;
  }

  function score(item, q) {
    if (!q) return 1;
    var hay = (item.label + " " + (item.hint || "") + " " + item.group).toLowerCase();
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    var s = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], at = hay.indexOf(w);
      if (at < 0) return 0;
      s += item.label.toLowerCase().indexOf(w) === 0 ? 3 : at < item.label.length ? 2 : 1;
    }
    return s;
  }

  function drawPalette() {
    var q = palInput.value.trim();
    palItems = paletteEntries().map(function (it) { return { it: it, s: score(it, q) }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return q ? b.s - a.s : 0; })
      .map(function (x) { return x.it; });
    palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
    var lastGroup = null;
    palList.innerHTML = palItems.length ? palItems.map(function (it, i) {
      var g = !q && it.group !== lastGroup ? '<li class="pg mono" role="presentation">' + esc(it.group) + "</li>" : "";
      lastGroup = it.group;
      return g + '<li role="option" id="po' + i + '" aria-selected="' + (i === palSel) + '" data-i="' + i + '">' +
        (it.status ? '<span class="pdot ' + esc(it.status) + '"></span>' : '<span class="pdot none"></span>') +
        '<span class="pl">' + esc(it.label) + "</span>" + (it.hint ? '<span class="ph2">' + esc(it.hint) + "</span>" : "") + "</li>";
    }).join("") : '<li class="empty">No matches</li>';
    palInput.setAttribute("aria-activedescendant", palItems.length ? "po" + palSel : "");
    var sel = document.getElementById("po" + palSel);
    if (sel) sel.scrollIntoView({ block: "nearest" });
  }

  function openPalette() {
    if (!pal.hidden) return;
    closeMenu();
    pal.hidden = false; palInput.value = ""; palSel = 0; drawPalette();
    requestAnimationFrame(function () { pal.classList.add("on"); palInput.focus(); });
  }
  function closePalette() {
    if (pal.hidden) return;
    pal.classList.remove("on");
    setTimeout(function () { if (!pal.classList.contains("on")) pal.hidden = true; }, 260);
  }
  function runItem(it) {
    if (!it) return;
    closePalette();
    if (it.run) { it.run(); return; }
    var after = it.cert != null ? function () {
      var el = document.getElementById("cert-" + it.cert);
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("flash"); setTimeout(function () { el.classList.remove("flash"); }, 1600); }
    } : null;
    if (location.hash === it.go || (it.go === "#/" && !location.hash)) { if (after) after(); return; }
    location.hash = it.go;
    if (after) setTimeout(after, 700);
  }

  document.getElementById("jumpBtn").addEventListener("click", openPalette);
  palInput.addEventListener("input", function () { palSel = 0; drawPalette(); });
  palInput.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { palSel = Math.min(palItems.length - 1, palSel + 1); drawPalette(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { palSel = Math.max(0, palSel - 1); drawPalette(); e.preventDefault(); }
    else if (e.key === "Enter") { runItem(palItems[palSel]); e.preventDefault(); }
  });
  palList.addEventListener("click", function (e) { var li = e.target.closest("[data-i]"); if (li) runItem(palItems[+li.getAttribute("data-i")]); });
  palList.addEventListener("mousemove", function (e) {
    var li = e.target.closest("[data-i]"); if (!li) return;
    var i = +li.getAttribute("data-i"); if (i !== palSel) { palSel = i; drawPalette(); }
  });
  pal.addEventListener("click", function (e) { if (e.target === pal) closePalette(); });

  document.addEventListener("keydown", function (e) {
    var typing = e.target.closest && e.target.closest("input, textarea, select, [contenteditable]");
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? openPalette() : closePalette(); return; }
    if (e.key === "Escape") { closePalette(); closeMenu(); var lb = document.getElementById("lightbox"); if (!lb.hidden) lb.click(); return; }
    if (!typing && e.key === "/" ) { e.preventDefault(); openPalette(); }
  });

  /* ------------------------------------------------------------ scroll: header + burn bar */
  var header = document.getElementById("header"), burn = document.getElementById("burn"), ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY, h = document.documentElement.scrollHeight - window.innerHeight;
      header.classList.toggle("scrolled", y > 8);
      burn.style.transform = "scaleX(" + (h > 0 ? Math.min(1, y / h) : 0) + ")";
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { if (current) setActive(current, false); });

  /* ------------------------------------------------------------ start */
  document.getElementById("themeBtn").addEventListener("click", toggleTheme);
  setTheme(root.getAttribute("data-theme") === "light" ? "light" : "dark");
  buildChrome();
  window.addEventListener("hashchange", function () { navigate(false); });
  navigate(true);
  onScroll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (current) setActive(current, false); });
})();

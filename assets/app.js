/* India Artisan Formalization Navigator — the browser interface.
   Every decision lives in ArtisanNav (assets/navigator.js); this file only moves
   strings between the form and the page. No network calls, no storage. */
(function () {
  "use strict";

  var A = window.ArtisanNav;

  var TEXTS = ["turnover", "thGoods", "thServices", "thGoodsLower", "thServicesLower", "hsnSix"];
  var SELECTS = ["supplies", "craft", "entity", "eco", "giStatus"];
  var CHECKS = ["interstate", "ecoIntrastateOnly", "exports", "lowerThreshold",
    "hasPan", "hasAadhaar", "haveUdyam", "haveGst", "haveIec", "haveVishwakarma"];

  function byId(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- fill the selects from the catalogue ---------- */

  function options(id, pairs) {
    var sel = byId(id);
    sel.textContent = "";
    pairs.forEach(function (p) {
      var o = document.createElement("option");
      o.value = p[0];
      o.textContent = p[1];
      sel.appendChild(o);
    });
  }

  function pairsOf(table) {
    return Object.keys(table).map(function (k) { return [k, table[k]]; });
  }

  options("supplies", pairsOf(A.SUPPLIES));
  options("eco", pairsOf(A.ECO));
  options("entity", pairsOf(A.ENTITY));
  options("craft", Object.keys(A.CRAFTS).map(function (k) { return [k, A.CRAFTS[k].label]; }));

  /* ---------- form <-> profile ---------- */

  function read() {
    var raw = {};
    TEXTS.forEach(function (k) { raw[k] = byId(k).value; });
    SELECTS.forEach(function (k) { raw[k] = byId(k).value; });
    CHECKS.forEach(function (k) { raw[k] = byId(k).checked; });
    return raw;
  }

  function write(raw) {
    TEXTS.forEach(function (k) { if (raw[k] != null) byId(k).value = raw[k]; });
    SELECTS.forEach(function (k) { if (raw[k] != null) byId(k).value = raw[k]; });
    CHECKS.forEach(function (k) { byId(k).checked = !!raw[k]; });
  }

  /* ---------- rendering ---------- */

  function reason(b, cls) {
    var li = el("li", cls);
    li.appendChild(document.createTextNode(b.text));
    var r = el("span", "rule");
    r.appendChild(el("b", null, "Rule: "));
    r.appendChild(document.createTextNode(b.rule));
    li.appendChild(r);
    return li;
  }

  function metaItem(key, value, href) {
    var d = el("div", "mi");
    d.appendChild(el("span", "mk", key));
    if (href) {
      var a = el("a", "mv", value);
      a.href = href;
      a.rel = "noopener noreferrer";
      a.target = "_blank";
      d.appendChild(a);
    } else {
      d.appendChild(el("span", "mv", value));
    }
    return d;
  }

  function stepCard(s) {
    var art = el("article", "step s-" + s.status);
    var head = el("div", "step-head");
    head.appendChild(el("h3", null, s.title));
    head.appendChild(el("span", "badge", s.statusLabel));
    art.appendChild(head);
    art.appendChild(el("p", "what", s.what));

    var why = el("ul", "why");
    s.because.forEach(function (b) { why.appendChild(reason(b, null)); });
    s.notes.forEach(function (n) { why.appendChild(reason(n, "relief")); });
    art.appendChild(why);

    var meta = el("div", "meta");
    meta.appendChild(metaItem("Who issues it", s.authority));
    if (s.portalName) meta.appendChild(metaItem("Where", s.portalName, s.portal));
    meta.appendChild(metaItem("Cost", s.fee));
    art.appendChild(meta);

    if (s.docs.length) {
      var d = el("details", "docs");
      d.appendChild(el("summary", null, "What to carry (" + s.docs.length + ")"));
      var ul = document.createElement("ul");
      s.docs.forEach(function (x) { ul.appendChild(el("li", null, x)); });
      d.appendChild(ul);
      art.appendChild(d);
    }
    return art;
  }

  function renderRoadmap(planned) {
    var root = byId("roadmap");
    root.textContent = "";
    planned.stages.forEach(function (st) {
      var steps = A.stepsForStage(planned, st.id);
      var live = steps.filter(function (s) { return s.status !== "skip"; });
      var gone = steps.filter(function (s) { return s.status === "skip"; });
      var sec = el("section", "stage");
      sec.appendChild(el("h2", null, st.title));
      sec.appendChild(el("p", "blurb", st.blurb));
      live.forEach(function (s) { sec.appendChild(stepCard(s)); });
      if (gone.length) {
        var d = el("details", "skipped");
        d.appendChild(el("summary", null, "Not needed for you in this stage (" + gone.length + ")"));
        var ul = document.createElement("ul");
        gone.forEach(function (s) {
          var li = document.createElement("li");
          li.appendChild(el("b", null, s.title + " — "));
          li.appendChild(document.createTextNode(s.because[0].text));
          ul.appendChild(li);
        });
        d.appendChild(ul);
        sec.appendChild(d);
      }
      root.appendChild(sec);
    });
  }

  function renderCounts(planned) {
    var body = byId("counts");
    body.textContent = "";
    Object.keys(A.STATUS)
      .filter(function (k) { return planned.summary[k] > 0; })
      .sort(function (a, b) { return A.STATUS[a].rank - A.STATUS[b].rank; })
      .forEach(function (k) {
        var tr = document.createElement("tr");
        tr.appendChild(el("td", null, A.STATUS[k].label));
        tr.appendChild(el("td", "num", String(planned.summary[k])));
        body.appendChild(tr);
      });
  }

  function renderChecklist(planned) {
    var ul = byId("checklist");
    ul.textContent = "";
    if (!planned.checklist.length) {
      ul.appendChild(el("li", null, "Nothing to carry yet."));
      return;
    }
    planned.checklist.forEach(function (c) {
      var li = document.createElement("li");
      li.appendChild(el("span", "box"));
      var d = el("div", null);
      d.appendChild(el("span", "doc", c.doc));
      d.appendChild(el("span", "for", "for " + c.forSteps.join(" · ")));
      li.appendChild(d);
      ul.appendChild(li);
    });
  }

  function renderVerdict(planned) {
    var g = planned.ctx.gst;
    var main = byId("gst-main");
    var sub = byId("gst-sub");
    if (g.already) {
      main.textContent = "Already registered";
      sub.textContent = "The filing duties run from the registration, not from your turnover.";
    } else if (g.status === "required") {
      main.textContent = "Required";
      sub.textContent = g.triggers[0].text;
    } else if (g.status === "check") {
      main.textContent = "Required unless the handicraft exemption applies";
      sub.textContent = "You sell goods to other States. A listed handicraft seller within the registration limit, with a PAN and an e-way bill, may be exempt — see the GST step and confirm.";
    } else {
      main.textContent = "Not required yet";
      sub.textContent = A.formatMoney(g.headroom) + " of room before the " +
        A.describeMoney(g.limit) + " threshold, and no other ground applies.";
    }
  }

  function showErrors(list) {
    var box = byId("errors");
    box.textContent = "";
    box.hidden = list.length === 0;
    list.forEach(function (m) { box.appendChild(el("li", null, m)); });
  }

  function syncVisibility() {
    byId("wrap-ecoIntrastateOnly").hidden = byId("eco").value !== "goods";
  }

  function render() {
    syncVisibility();
    var out = A.parseProfile(read());
    showErrors(out.errors);
    if (!out.value) {
      byId("gst-main").textContent = "Check the amounts";
      byId("gst-sub").textContent = "One of the figures above cannot be read as a number.";
      byId("counts").textContent = "";
      byId("roadmap").textContent = "";
      byId("checklist").textContent = "";
      return;
    }
    var planned = A.plan(out.value);
    renderVerdict(planned);
    renderCounts(planned);
    renderRoadmap(planned);
    renderChecklist(planned);
  }

  TEXTS.forEach(function (k) { byId(k).addEventListener("input", render); });
  SELECTS.forEach(function (k) { byId(k).addEventListener("change", render); });
  CHECKS.forEach(function (k) { byId(k).addEventListener("change", render); });

  byId("print").addEventListener("click", function () { window.print(); });
  byId("reset").addEventListener("click", function () {
    var d = {};
    Object.keys(A.DEFAULT_PROFILE).forEach(function (k) { d[k] = A.DEFAULT_PROFILE[k]; });
    Object.keys(A.DEFAULT_RULES).forEach(function (k) { d[k] = A.DEFAULT_RULES[k]; });
    write(d);
    render();
  });

  write(Object.assign({}, A.DEFAULT_PROFILE, A.DEFAULT_RULES));
  render();
})();

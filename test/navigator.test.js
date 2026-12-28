"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const N = require("../assets/navigator.js");

const R = (rupees) => BigInt(rupees) * 100n; // rupees -> paise

// A complete, valid profile. Each test overrides only what it is about.
function profile(over) {
  return Object.assign({
    turnover: R(600000),
    supplies: "goods",
    interstate: false,
    eco: "none",
    ecoIntrastateOnly: true,
    exports: false,
    lowerThreshold: false,
    thGoods: R(4000000),
    thServices: R(2000000),
    hsnSix: R(50000000),
    craft: "handloom",
    giStatus: "unknown",
    entity: "individual",
    hasPan: true,
    hasAadhaar: true,
    have: { udyam: false, gst: false, iec: false, vishwakarma: false }
  }, over || {}, (over && over.have) ? { have: Object.assign({ udyam: false, gst: false, iec: false, vishwakarma: false }, over.have) } : {});
}

const byId = (planned, id) => planned.steps.find((s) => s.id === id);
const codes = (v) => v.triggers.map((t) => t.code).sort();

/* ---------- money ---------- */

test("parseMoney accepts the forms an Indian form actually gets", () => {
  assert.equal(N.parseMoney("40000"), R(40000));
  assert.equal(N.parseMoney("12,50,000"), R(1250000));
  assert.equal(N.parseMoney("12.5L"), R(1250000));
  assert.equal(N.parseMoney("12.5 lakh"), R(1250000));
  assert.equal(N.parseMoney("1.2cr"), R(12000000));
  assert.equal(N.parseMoney("1.2 crore"), R(12000000));
  assert.equal(N.parseMoney("₹40,00,000"), R(4000000));
  assert.equal(N.parseMoney("Rs. 5,000"), R(5000));
  assert.equal(N.parseMoney(""), 0n);
  assert.equal(N.parseMoney(null), 0n);
  assert.equal(N.parseMoney(R(7)), R(7)); // a BigInt passes straight through
});

test("parseMoney keeps paise exact and rounds half up", () => {
  assert.equal(N.parseMoney("10.5"), 1050n);
  assert.equal(N.parseMoney("10.567"), 1057n); // 1056.7 paise -> 1057
  assert.equal(N.parseMoney("0.004"), 0n);
  assert.equal(N.parseMoney("0.005"), 1n);
});

test("parseMoney refuses what it cannot trust", () => {
  assert.equal(N.parseMoney("about five lakh"), null);
  assert.equal(N.parseMoney("-500"), null);
  assert.equal(N.parseMoney("1e9"), null);
  assert.equal(N.parseMoney("12..5"), null);
  assert.equal(N.parseMoney("99999999999999999999"), null); // past MAX_MONEY
});

test("money is formatted with Indian grouping", () => {
  assert.equal(N.groupIndian("1250000"), "12,50,000");
  assert.equal(N.groupIndian("999"), "999");
  assert.equal(N.groupIndian("1000"), "1,000");
  assert.equal(N.formatMoney(R(4000000)), "₹40,00,000");
  assert.equal(N.formatMoney(1057n), "₹10.57");
  assert.equal(N.formatMoney(1050n), "₹10.50");
  assert.equal(N.formatMoney(-R(5)), "-₹5");
});

test("describeMoney says 40 lakh, not 4000000", () => {
  assert.equal(N.describeMoney(R(4000000)), "40 lakh");
  assert.equal(N.describeMoney(R(15000000)), "1.5 crore");
  assert.equal(N.describeMoney(R(999)), "₹999");
});

/* ---------- which threshold applies ---------- */

test("the higher goods threshold applies only to a goods-only supplier", () => {
  assert.equal(N.thresholdFor(profile({ supplies: "goods" })), R(4000000));
  assert.equal(N.thresholdFor(profile({ supplies: "services" })), R(2000000));
  assert.equal(N.thresholdFor(profile({ supplies: "both" })), R(2000000));
});

test("parseProfile picks the lower-threshold fields for a special-category State", () => {
  const raw = Object.assign({}, N.DEFAULT_PROFILE, N.DEFAULT_RULES, { lowerThreshold: true });
  const out = N.parseProfile(raw);
  assert.deepEqual(out.errors, []);
  assert.equal(out.value.thGoods, R(2000000));
  assert.equal(out.value.thServices, R(1000000));
});

test("parseProfile reports a bad amount instead of guessing one", () => {
  const raw = Object.assign({}, N.DEFAULT_PROFILE, N.DEFAULT_RULES, { turnover: "a few lakhs" });
  const out = N.parseProfile(raw);
  assert.equal(out.value, null);
  assert.equal(out.errors.length, 1);
  assert.match(out.errors[0], /Annual turnover/);
});

test("parseProfile treats an export as an inter-State supply", () => {
  const raw = Object.assign({}, N.DEFAULT_PROFILE, N.DEFAULT_RULES, { exports: true, interstate: false });
  assert.equal(N.parseProfile(raw).value.interstate, true);
});

/* ---------- the GST verdict ---------- */

test("below the threshold with no trigger, GST is not required yet", () => {
  const v = N.gstVerdict(profile());
  assert.equal(v.status, "soon");
  assert.deepEqual(v.triggers, []);
  assert.equal(v.headroom, R(3400000));
  assert.equal(v.over, false);
});

test("crossing the threshold is itself a trigger, and the line is exclusive", () => {
  assert.equal(N.gstVerdict(profile({ turnover: R(4000000) })).status, "soon"); // exactly at the line
  const v = N.gstVerdict(profile({ turnover: R(4000000) + 1n }));
  assert.equal(v.status, "required");
  assert.deepEqual(codes(v), ["threshold"]);
  assert.match(v.triggers[0].rule, /s\.22/);
});

test("inter-State supply of goods: required unless the handicraft exemption applies (Notification 3/2018-IT)", () => {
  const v = N.gstVerdict(profile({ turnover: R(50000), interstate: true }));
  assert.equal(v.status, "check");
  assert.deepEqual(codes(v), ["interstate-goods"]);
  assert.match(v.reliefs[v.reliefs.length - 1].rule, /Notification 3\/2018-Integrated Tax/);
  assert.match(v.reliefs[v.reliefs.length - 1].text, /PAN.*e-way bill/);
  // The exemption limit is the s.22(1) figure (the services field), not the higher goods-only limit.
  assert.equal(N.gstVerdict(profile({ turnover: R(2000000), interstate: true })).status, "check");
  const over = N.gstVerdict(profile({ turnover: R(2000000) + 1n, interstate: true }));
  assert.equal(over.status, "required");
  assert.ok(!over.reliefs.some((r) => /3\/2018/.test(r.rule)));
  // A marketplace beyond the State keeps its own compulsory ground.
  assert.equal(N.gstVerdict(profile({ turnover: R(50000), interstate: true, eco: "goods", ecoIntrastateOnly: false })).status, "required");
  // The GST step and the marketplace step follow the verdict.
  const planned = N.plan(profile({ turnover: R(50000), interstate: true, eco: "goods", ecoIntrastateOnly: true }));
  // Review fix: an in-State marketplace seller who also ships to other States cannot use the marketplace exemption.
  assert.equal(byId(planned, "gst").status, "required");
  assert.match(byId(planned, "gst").because[0].text, /make no inter-State supply/);
  assert.equal(N.STATUS.check.label, "Required unless exempt — confirm");
  assert.ok(!byId(planned, "eco").because.some((b) => /enrolment number route/.test(b.text)));
});

test("PAN step names Form 93 for an individual or proprietor, Form 94 for a group (from 1 April 2026)", () => {
  for (const entity of ["individual", "proprietor"]) {
    const t = byId(N.plan(profile({ entity, hasPan: false })), "pan").because[0].text;
    assert.match(t, /Form 93/);
    assert.match(t, /replaced Form 49A on 1 April 2026/);
  }
  assert.match(byId(N.plan(profile({ entity: "group", hasPan: false })), "pan").because[0].text, /Form 94/);
});

test("inter-State supply of services alone does not, and says why", () => {
  const v = N.gstVerdict(profile({ turnover: R(50000), interstate: true, supplies: "services" }));
  assert.equal(v.status, "soon");
  assert.deepEqual(v.triggers, []);
  assert.equal(v.reliefs.length, 1);
  assert.match(v.reliefs[0].text, /Inter-State supply of services/);
});

test("an export registers you, without double-counting the inter-State ground", () => {
  const v = N.gstVerdict(profile({ turnover: R(50000), exports: true, interstate: true }));
  assert.equal(v.status, "required");
  assert.deepEqual(codes(v), ["export"]);
  assert.match(v.triggers[0].rule, /IGST Act, 2017 s\.7\(5\)/);
});

test("marketplace goods: beyond the State registers you, inside it does not", () => {
  const out = N.gstVerdict(profile({ eco: "goods", ecoIntrastateOnly: false }));
  assert.equal(out.status, "required");
  assert.deepEqual(codes(out), ["eco-goods"]);

  const inside = N.gstVerdict(profile({ eco: "goods", ecoIntrastateOnly: true }));
  assert.equal(inside.status, "soon");
  assert.equal(inside.reliefs.length, 1);
  assert.match(inside.reliefs[0].rule, /check current rules/);
});

test("marketplace services below the threshold are exempt, with the condition stated", () => {
  const v = N.gstVerdict(profile({ supplies: "services", eco: "services" }));
  assert.equal(v.status, "soon");
  assert.equal(v.reliefs.length, 1);
  assert.match(v.reliefs[0].text, /Supplying services through a marketplace/);
});

test("an existing registration is reported as done but still lists the grounds", () => {
  const v = N.gstVerdict(profile({ have: { gst: true }, interstate: true }));
  assert.equal(v.status, "done");
  assert.equal(v.already, true);
  assert.deepEqual(codes(v), ["interstate-goods"]);
});

/* ---------- HSN ---------- */

test("HSN digits step up only above the notified line", () => {
  assert.equal(N.hsnDigits(profile({ turnover: R(50000000) })), 4);
  assert.equal(N.hsnDigits(profile({ turnover: R(50000000) + 1n })), 6);
});

test("the HSN step names a chapter for the craft and never a full code", () => {
  const s = byId(N.plan(profile({ craft: "carpet" })), "hsn");
  const text = s.because.map((b) => b.text).join(" ");
  assert.match(text, /chapter 57 \(Carpets and other textile floor coverings\)/);
  assert.match(text, /confirm the full code/i);
  assert.equal(/chapter \d{3}/.test(text), false);
});

test("a craft with no chapter mapping says nothing about chapters", () => {
  const s = byId(N.plan(profile({ craft: "other" })), "hsn");
  assert.equal(s.because.some((b) => /chapter/.test(b.text)), false);
});

/* ---------- the plan ---------- */

test("every reason a user is shown carries a named rule", () => {
  const seen = new Set();
  [profile(), profile({ exports: true, turnover: R(9000000) }),
   profile({ eco: "goods", ecoIntrastateOnly: false, craft: "silk", giStatus: "yes", entity: "group" }),
   profile({ hasPan: false, hasAadhaar: false, craft: "jewellery", giStatus: "no" }),
   profile({ have: { udyam: true, gst: true, iec: true, vishwakarma: true }, exports: true })
  ].forEach((p) => {
    const planned = N.plan(p);
    planned.steps.forEach((s) => {
      seen.add(s.status);
      assert.ok(s.because.length >= 1, s.id + " gave no reason");
      s.because.forEach((b) => {
        assert.ok(b.text && b.text.length > 10, s.id + " has an empty reason");
        assert.ok(b.rule && b.rule.length > 10, s.id + " shows a reason with no rule");
      });
      s.notes.forEach((n) => assert.ok(n.rule && n.rule.length > 10, s.id + " note without a rule"));
    });
  });
  // The fixtures above between them exercise every status the UI can render.
  assert.deepEqual([...seen].sort(), ["done", "optional", "recommended", "required", "skip", "soon"]);
});

test("step ids are unique and every step sits in a declared stage", () => {
  const ids = N.STEPS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  const stages = new Set(N.STAGES.map((s) => s.id));
  N.STEPS.forEach((s) => assert.ok(stages.has(s.stage), s.id + " has no stage"));
});

test("Udyam is the first required step, and the no-PAN route is named", () => {
  const planned = N.plan(profile({ hasPan: false }));
  assert.equal(byId(planned, "udyam").status, "required");
  assert.equal(byId(planned, "pan").status, "required");
  assert.match(byId(planned, "udyam").because.map((b) => b.text).join(" "), /Udyam Assist Platform/);
  assert.match(byId(planned, "udyam").fee, /No fee/);

  const held = N.plan(profile({ have: { udyam: true } }));
  assert.equal(byId(held, "udyam").status, "done");
});

test("PM Vishwakarma is for individuals, not for a group", () => {
  assert.equal(byId(N.plan(profile({ entity: "individual" })), "vishwakarma").status, "recommended");
  assert.equal(byId(N.plan(profile({ entity: "group" })), "vishwakarma").status, "optional");
  assert.equal(byId(N.plan(profile({ have: { vishwakarma: true } })), "vishwakarma").status, "done");
});

test("the GI step turns on only when a GI actually covers the craft", () => {
  assert.equal(byId(N.plan(profile({ giStatus: "yes" })), "gi").status, "recommended");
  assert.equal(byId(N.plan(profile({ giStatus: "unknown" })), "gi").status, "optional");
  assert.equal(byId(N.plan(profile({ giStatus: "no" })), "gi").status, "skip");
  assert.match(N.STEPS.find((s) => s.id === "gi").rule, /Geographical Indications of Goods \(Registration and Protection\) Act, 1999/);
});

test("marks follow the craft, not the turnover", () => {
  const silk = N.plan(profile({ craft: "silk" }));
  assert.notEqual(byId(silk, "mark-silk-mark").status, "skip");
  assert.notEqual(byId(silk, "mark-handloom-mark").status, "skip");

  const pot = N.plan(profile({ craft: "pottery" }));
  assert.equal(byId(pot, "mark-silk-mark").status, "skip");
  assert.equal(byId(pot, "mark-handloom-mark").status, "skip");
  assert.notEqual(byId(pot, "mark-craftmark").status, "skip"); // craftmark covers every craft
});

test("a mark is recommended once you sell to strangers, optional before that", () => {
  assert.equal(byId(N.plan(profile()), "mark-craftmark").status, "optional");
  assert.equal(byId(N.plan(profile({ eco: "goods" })), "mark-craftmark").status, "recommended");
  assert.equal(byId(N.plan(profile({ interstate: true })), "mark-craftmark").status, "recommended");
});

test("the export steps appear only for an exporter", () => {
  const home = N.plan(profile());
  ["lut", "iec", "adcode", "rcmc"].forEach((id) => assert.equal(byId(home, id).status, "skip", id));

  const ex = N.plan(profile({ exports: true }));
  assert.equal(byId(ex, "lut").status, "required");
  assert.equal(byId(ex, "iec").status, "required");
  assert.equal(byId(ex, "adcode").status, "required");
  assert.equal(byId(ex, "rcmc").status, "recommended");
  assert.equal(byId(ex, "gst").status, "required");
  assert.equal(byId(N.plan(profile({ exports: true, have: { iec: true } })), "iec").status, "done");
});

test("the marketplace step is a gate only when a marketplace is in play", () => {
  assert.equal(byId(N.plan(profile()), "eco").status, "skip");
  const m = N.plan(profile({ eco: "goods", ecoIntrastateOnly: true }));
  assert.equal(byId(m, "eco").status, "required");
  assert.match(m.steps.find((s) => s.id === "eco").because.map((b) => b.text).join(" "), /enrolment number/);
});

/* ---------- the document checklist ---------- */

test("the checklist is deduplicated and drawn only from the live steps", () => {
  const planned = N.plan(profile({ exports: true, craft: "silk", giStatus: "yes" }));
  const docs = planned.checklist.map((c) => c.doc.toLowerCase());
  assert.equal(new Set(docs).size, docs.length);
  assert.ok(planned.checklist.length > 5);

  const live = new Set();
  planned.steps.forEach((s) => {
    if (s.status === "required" || s.status === "recommended") s.docs.forEach((d) => live.add(d.toLowerCase()));
  });
  docs.forEach((d) => assert.ok(live.has(d), d + " is in the checklist but no live step asked for it"));
  assert.equal(docs.length, live.size);

  // The most-asked-for paper comes first.
  const counts = planned.checklist.map((c) => c.forSteps.length);
  assert.deepEqual(counts, counts.slice().sort((a, b) => b - a));
});

test("a skipped step's documents stay out of the checklist", () => {
  const planned = N.plan(profile({ exports: false }));
  const docs = planned.checklist.map((c) => c.doc);
  assert.equal(docs.some((d) => /AD code letter/.test(d)), false);
});

test("the summary counts every step exactly once", () => {
  const planned = N.plan(profile());
  const total = Object.keys(planned.summary).reduce((a, k) => a + planned.summary[k], 0);
  assert.equal(total, planned.steps.length);
  assert.equal(planned.steps.length, N.STEPS.length);
});

test("stepsForStage returns the catalogue order for that stage", () => {
  const planned = N.plan(profile());
  const got = N.stepsForStage(planned, "exist").map((s) => s.id);
  assert.deepEqual(got, N.STEPS.filter((s) => s.stage === "exist").map((s) => s.id));
  assert.equal(N.STAGES.reduce((a, st) => a + N.stepsForStage(planned, st.id).length, 0), planned.steps.length);
});

test("no step claims a fee or a figure it cannot source", () => {
  N.STEPS.forEach((s) => {
    assert.ok(s.fee && s.fee.length > 3, s.id + " has no fee line");
    // Any rupee figure in a fee line must be hedged, since fees change.
    if (/₹|\d/.test(s.fee)) assert.match(s.fee, /check current rules|No fee|vary|varies/i, s.id + ": " + s.fee);
  });
});

test("handicraft 'check' verdict: counted, its papers listed, and the reason says when the exemption cannot help", () => {
  // Review fix: summary() had no 'check' counter (NaN, so the GST step vanished from the totals) and
  // checklist() dropped the GST papers.
  const planned = N.plan(profile({ turnover: R(2000000), interstate: true })); // exactly at the s.22(1) limit
  assert.equal(byId(planned, "gst").status, "check");
  assert.equal(planned.summary.check, 1);
  const total = Object.keys(planned.summary).reduce((a, k) => a + planned.summary[k], 0);
  assert.equal(total, planned.steps.length);
  for (const d of byId(planned, "gst").docs) assert.ok(planned.checklist.some((c) => c.doc === d), d);
  assert.match(byId(planned, "gst").because[0].text, /may be exempt: see the conditions below/);
  // Rs 30 lakh, goods only: under the 40 lakh goods limit but above the 20 lakh exemption limit.
  const over = N.gstVerdict(profile({ turnover: R(3000000), interstate: true }));
  assert.equal(over.status, "required");
  assert.match(over.triggers[0].text, /stops at the 20 lakh limit, and your turnover is above it/);
  // Special-category State: the lower services figure is the exemption limit.
  assert.equal(N.gstVerdict(profile({ turnover: R(1500000), interstate: true, thServices: R(1000000) })).status, "required");
  assert.equal(N.gstVerdict(profile({ turnover: R(1000000), interstate: true, thServices: R(1000000) })).status, "check");
});

test("money: a comma only as a thousands separator (trap 25)", () => {
  assert.equal(N.parseMoney("12,50,000"), R(1250000));
  assert.equal(N.parseMoney("1,250,000"), R(1250000));
  assert.equal(N.parseMoney("12,50,000.50"), R(1250000) + 50n);
  assert.equal(N.parseMoney("12.5L"), R(1250000));
  assert.equal(N.parseMoney("1,5"), null);
  assert.equal(N.parseMoney("25,00,00"), null);
  assert.equal(N.parseMoney("80,50"), null);
  assert.equal(N.parseMoney("1,00,00"), null);
  const r = N.parseProfile(Object.assign({}, N.DEFAULT_PROFILE, N.DEFAULT_RULES, { turnover: "25,00,00" }));
  assert.equal(r.value, null);
  assert.match(r.errors[0], /could not read .25,00,00./);
});

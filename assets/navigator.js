/* India Artisan Formalization Navigator — pure logic. No DOM, no network, no storage.

   Money is BigInt paise, so no currency figure is ever a binary float.
   Every threshold, fee and digit count that the law can change arrives in the
   profile as a user-editable value; nothing is hard-coded as "the current rate".
   Each recommendation carries the named rule it came from.

   Works as a browser global (window.ArtisanNav) and a CommonJS module. */
(function (root) {
  "use strict";

  var MAX_MONEY = 10n ** 15n; // 10 lakh crore paise — far beyond any micro unit

  /* ---------- money ---------- */

  // "12,50,000" | "12.5L" | "12.5 lakh" | "1.2cr" | "40000" -> BigInt paise.
  // Returns null when the text is not a number we can trust.
  function parseMoney(text) {
    if (typeof text === "bigint") return text;
    var s = String(text == null ? "" : text).trim().toLowerCase();
    if (s === "") return 0n;
    s = s.replace(/^(?:₹|rs\.?|inr)\s*/, "");
    var mult = 1n;
    var suffix = s.match(/(lakhs?|lacs?|l|crores?|crs?|cr)$/);
    if (suffix) {
      mult = /^(c|cr)/.test(suffix[1]) ? 10000000n : 100000n;
      s = s.slice(0, s.length - suffix[1].length).trim();
    }
    s = s.replace(/\s/g, "");
    // A comma only between thousands (12,50,000 or 1,250,000): "1,5" or "25,00,00" is refused, not read as 15 or 2,50,000.
    var whole0 = s.split(".")[0];
    if (whole0.indexOf(",") >= 0 && !/^\d{1,3}(,\d{3})+$/.test(whole0) && !/^\d{1,2}(,\d{2})*,\d{3}$/.test(whole0)) return null;
    s = s.replace(/,/g, "");
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    var parts = s.split(".");
    var whole = BigInt(parts[0]);
    var paise = whole * 100n * mult;
    if (parts[1]) {
      // Keep the fraction exact: scale it by 100 paise x the suffix, then round.
      var frac = parts[1];
      var num = BigInt(frac) * 100n * mult;
      var den = 10n ** BigInt(frac.length);
      paise += (num + den / 2n) / den;
    }
    if (paise > MAX_MONEY) return null;
    return paise;
  }

  // Indian digit grouping: 12,50,000 — last three digits, then pairs.
  function groupIndian(digits) {
    if (digits.length <= 3) return digits;
    var head = digits.slice(0, digits.length - 3);
    var tail = digits.slice(digits.length - 3);
    var out = [];
    while (head.length > 2) {
      out.unshift(head.slice(head.length - 2));
      head = head.slice(0, head.length - 2);
    }
    if (head) out.unshift(head);
    return out.join(",") + "," + tail;
  }

  // Whole rupees when the paise are zero, two decimals otherwise.
  function formatMoney(paise) {
    var neg = paise < 0n;
    var abs = neg ? -paise : paise;
    var rupees = abs / 100n;
    var rem = abs % 100n;
    var s = "₹" + groupIndian(rupees.toString());
    if (rem !== 0n) s += "." + (rem < 10n ? "0" : "") + rem.toString();
    return (neg ? "-" : "") + s;
  }

  // 40,00,000 paise-free shorthand for prose: "40 lakh", "1.5 crore".
  function describeMoney(paise) {
    var rupees = paise / 100n;
    if (rupees >= 10000000n && rupees % 100000n === 0n) {
      var cr = Number(rupees) / 10000000;
      return (Math.round(cr * 100) / 100) + " crore";
    }
    if (rupees >= 100000n && rupees % 1000n === 0n) {
      var l = Number(rupees) / 100000;
      return (Math.round(l * 100) / 100) + " lakh";
    }
    return formatMoney(paise);
  }

  /* ---------- the profile ---------- */

  var SUPPLIES = { goods: "Goods only", services: "Services only", both: "Both goods and services" };
  var ECO = {
    none: "No marketplace selling",
    goods: "Goods through a marketplace (Amazon, Flipkart, Etsy, Meesho…)",
    services: "Services through a marketplace"
  };
  var ENTITY = {
    individual: "Individual artisan working alone or with family",
    proprietor: "Proprietorship with hired workers",
    group: "Self-help group, producer company, society or co-operative"
  };

  // Defaults shown in the editable "check current rules" fields.
  var DEFAULT_RULES = {
    thGoods: "40,00,000",
    thGoodsLower: "20,00,000",
    thServices: "20,00,000",
    thServicesLower: "10,00,000",
    hsnSix: "5,00,00,000"
  };

  var DEFAULT_PROFILE = {
    turnover: "6,00,000",
    supplies: "goods",
    interstate: false,
    eco: "none",
    ecoIntrastateOnly: true,
    exports: false,
    lowerThreshold: false,
    craft: "handloom",
    giStatus: "unknown",
    entity: "individual",
    hasPan: true,
    hasAadhaar: true,
    haveUdyam: false,
    haveGst: false,
    haveIec: false,
    haveVishwakarma: false
  };

  // Turn raw form strings into a validated profile. Returns {value, errors}.
  function parseProfile(raw) {
    raw = raw || {};
    var errors = [];
    function money(key, label) {
      var v = parseMoney(raw[key]);
      if (v === null) errors.push(label + ": could not read \u201c" + String(raw[key]) + "\u201d. Enter a plain number, or a figure like 12,50,000 / 12.5L / 1.2cr (commas only between thousands).");
      return v === null ? 0n : v;
    }
    function pick(key, table, fallback) {
      return Object.prototype.hasOwnProperty.call(table, raw[key]) ? raw[key] : fallback;
    }
    var lower = !!raw.lowerThreshold;
    var value = {
      turnover: money("turnover", "Annual turnover"),
      supplies: pick("supplies", SUPPLIES, "goods"),
      interstate: !!raw.interstate,
      eco: pick("eco", ECO, "none"),
      ecoIntrastateOnly: !!raw.ecoIntrastateOnly,
      exports: !!raw.exports,
      lowerThreshold: lower,
      thGoods: money(lower ? "thGoodsLower" : "thGoods", "Goods registration threshold"),
      thServices: money(lower ? "thServicesLower" : "thServices", "Services registration threshold"),
      hsnSix: money("hsnSix", "Turnover above which six HSN digits apply"),
      craft: Object.prototype.hasOwnProperty.call(CRAFTS, raw.craft) ? raw.craft : "other",
      giStatus: raw.giStatus === "yes" || raw.giStatus === "no" ? raw.giStatus : "unknown",
      entity: pick("entity", ENTITY, "individual"),
      hasPan: !!raw.hasPan,
      hasAadhaar: !!raw.hasAadhaar,
      have: {
        udyam: !!raw.haveUdyam,
        gst: !!raw.haveGst,
        iec: !!raw.haveIec,
        vishwakarma: !!raw.haveVishwakarma
      }
    };
    if (value.eco === "none") value.ecoIntrastateOnly = true;
    if (value.exports) value.interstate = true; // an export is an inter-State supply
    return { value: errors.length ? null : value, errors: errors };
  }

  /* ---------- GST: is it actually required? ---------- */

  // The higher goods threshold applies only to someone supplying goods alone.
  function thresholdFor(p) {
    return p.supplies === "goods" ? p.thGoods : p.thServices;
  }

  function thresholdLabel(p) {
    if (p.supplies === "goods") return "goods";
    if (p.supplies === "services") return "services";
    return "a supplier of both goods and services (the lower, services limit applies)";
  }

  // Grounds on which registration is compulsory whatever the turnover.
  function gstTriggers(p) {
    var out = [];
    if (p.exports) out.push({
      code: "export",
      text: "You export. An export is treated as an inter-State supply, so registration is needed whatever your turnover.",
      rule: "IGST Act, 2017 s.7(5) with CGST Act, 2017 s.24"
    });
    if (p.interstate && p.supplies !== "services" && !p.exports) out.push({
      code: "interstate-goods",
      text: "You sell goods to buyers in other States. Inter-State taxable supply of goods is compulsory registration with no turnover floor.",
      rule: "CGST Act, 2017 s.24"
    });
    if (p.eco === "goods" && !p.ecoIntrastateOnly) out.push({
      code: "eco-goods",
      text: "You sell goods through a marketplace beyond your own State. Supplying goods through an e-commerce operator that collects tax at source is compulsory registration.",
      rule: "CGST Act, 2017 s.24 with s.52"
    });
    return out;
  }

  // Exemptions that keep you out of the net — each one stated as a condition to confirm.
  function gstReliefs(p) {
    var out = [];
    if (p.eco === "goods" && p.ecoIntrastateOnly) out.push({
      text: "Selling goods through a marketplace only inside your own State: an exemption from compulsory registration exists for sellers below the threshold, subject to conditions including taking an enrolment number on the GST portal and making no inter-State supply. Confirm the current conditions before you rely on it.",
      rule: "Exemption notified under CGST Act, 2017 s.23(2) — check current rules"
    });
    if (p.eco === "services") out.push({
      text: "Supplying services through a marketplace: an exemption from compulsory registration exists for suppliers below the threshold, other than the services on which the operator itself pays the tax. Confirm which services are covered.",
      rule: "Exemption notified for suppliers of services through an e-commerce operator — check current rules"
    });
    if (p.interstate && p.supplies === "services") out.push({
      text: "Inter-State supply of services: an exemption from compulsory registration exists up to the threshold, so crossing a State line with a service does not by itself register you. Goods are treated differently.",
      rule: "Exemption notified under IGST Act, 2017 s.20 with CGST Act s.23 — check current rules"
    });
    return out;
  }

  // Notification 3/2018-Integrated Tax (22 October 2018, replacing 8/2017): inter-State sellers of listed handicraft or
  // hand-made goods are exempt from registration within the s.22(1) limit, with a PAN and an e-way bill. Text:
  // https://taxguru.in/?p=661103, checked 22 December 2026. The list it cites (21/2018-Central Tax (Rate)) was replaced in
  // September 2025 and nothing from 2026 confirms the exemption, so it is shown as a condition to confirm, never as a verdict.
  var HANDICRAFT_RELIEF = {
    text: "You may be exempt from registering for these inter-State sales if all of these hold: your goods are handicrafts listed in the exemption, or listed products made mainly by hand by craftspeople (leather articles, carved wood, bamboo, handloom textiles, hand printing and embroidery, carpets, pottery, metal ware, dolls and toys, folk paintings and others); your total sales across India stay within the section 22(1) registration limit (the services limit entered here); you have a PAN; and you generate an e-way bill for each consignment. Selling through an online marketplace has its own rules. Confirm with the GST helpdesk before you rely on it.",
    rule: "Notification 3/2018-Integrated Tax, 22 October 2018 — the product list it refers to was replaced in September 2025, so check current rules"
  };

  function gstVerdict(p) {
    var triggers = gstTriggers(p);
    var limit = thresholdFor(p);
    var over = p.turnover > limit;
    // Only ground is inter-State sale of goods, within the s.22(1) limit: the handicraft exemption may apply.
    // Not with marketplace goods sales: the in-State marketplace exemption needs no inter-State supply at all.
    var onlyInterstate = triggers.length === 1 && triggers[0].code === "interstate-goods";
    var maybeExempt = onlyInterstate && p.turnover <= p.thServices && p.eco !== "goods";
    // Say why the handicraft exemption does or does not help, so "no turnover floor" is not read as the whole story.
    if (maybeExempt) triggers[0].text += " A handicraft seller within the registration limit may be exempt: see the conditions below.";
    else if (onlyInterstate && p.turnover > p.thServices) triggers[0].text +=
      " The exemption for handicraft sellers stops at the " + describeMoney(p.thServices) + " limit, and your turnover is above it.";
    else if (onlyInterstate) triggers[0].text +=
      " The exemption for handicraft sellers does not cover your marketplace sales, and the marketplace exemption needs you to make no inter-State supply (check current rules).";
    if (over) triggers.push({
      code: "threshold",
      text: "Your annual turnover of " + formatMoney(p.turnover) + " is above the " + describeMoney(limit) +
        " registration threshold for " + thresholdLabel(p) + ".",
      rule: "CGST Act, 2017 s.22 — the amount is set by notification and differs by State, so it is an editable field here"
    });
    return {
      status: p.have.gst ? "done" : (maybeExempt ? "check" : (triggers.length ? "required" : "soon")),
      triggers: triggers,
      reliefs: maybeExempt ? gstReliefs(p).concat([HANDICRAFT_RELIEF]) : gstReliefs(p),
      limit: limit,
      over: over,
      headroom: over ? 0n : limit - p.turnover,
      already: p.have.gst
    };
  }

  // Invoices carry four HSN digits, or six once turnover passes the notified line.
  function hsnDigits(p) {
    return p.turnover > p.hsnSix ? 6 : 4;
  }

  /* ---------- craft catalogue ---------- */

  // HSN chapter headings are from the Harmonized System itself and are stable;
  // the full eight-digit code for a particular product is not guessed here.
  var CRAFTS = {
    handloom: {
      label: "Handloom fabric, saris, stoles, dhotis",
      chapters: [["52", "Cotton"], ["54", "Man-made filaments"], ["58", "Special woven fabrics, embroidery"], ["62", "Apparel, not knitted"], ["63", "Other made-up textile articles"]],
      marks: ["handloom-mark", "india-handloom", "craftmark"]
    },
    silk: {
      label: "Silk yarn, silk fabric and silk saris",
      chapters: [["50", "Silk"], ["62", "Apparel, not knitted"]],
      marks: ["silk-mark", "handloom-mark", "india-handloom", "craftmark"]
    },
    carpet: {
      label: "Hand-knotted carpets, durries and rugs",
      chapters: [["57", "Carpets and other textile floor coverings"]],
      marks: ["craftmark"]
    },
    embroidery: {
      label: "Embroidery, appliqué and hand-printed textiles",
      chapters: [["58", "Special woven fabrics, embroidery"], ["62", "Apparel, not knitted"], ["63", "Other made-up textile articles"]],
      marks: ["handloom-mark", "craftmark"]
    },
    wood: {
      label: "Wood carving, inlay, furniture and wooden toys",
      chapters: [["44", "Wood and articles of wood"], ["94", "Furniture, lamps and lighting"], ["95", "Toys, games and sports requisites"]],
      marks: ["craftmark"]
    },
    metal: {
      label: "Brass, bell metal, bidri, dhokra and metal utensils",
      chapters: [["74", "Copper and articles thereof"], ["76", "Aluminium and articles thereof"], ["83", "Miscellaneous articles of base metal"]],
      marks: ["craftmark"]
    },
    pottery: {
      label: "Pottery, terracotta, blue pottery and tiles",
      chapters: [["69", "Ceramic products"]],
      marks: ["craftmark"]
    },
    leather: {
      label: "Leather bags, footwear and leather puppets",
      chapters: [["42", "Articles of leather, saddlery, travel goods"], ["64", "Footwear"]],
      marks: ["craftmark"]
    },
    jewellery: {
      label: "Jewellery — precious metal or imitation",
      chapters: [["71", "Pearls, precious stones and metals, imitation jewellery"]],
      marks: ["craftmark"],
      note: "If you work in gold or silver, hallmarking rules made by the Bureau of Indian Standards may apply to your jewellery. They are specific to the metal, the article and the district — check current rules before you sell."
    },
    bamboo: {
      label: "Bamboo, cane, grass and reed products",
      chapters: [["46", "Basketware, wickerwork, plaiting materials"], ["94", "Furniture, lamps and lighting"]],
      marks: ["craftmark"]
    },
    stone: {
      label: "Stone carving, marble inlay and sculpture",
      chapters: [["68", "Articles of stone, plaster and cement"], ["97", "Works of art and collectors' pieces"]],
      marks: ["craftmark"]
    },
    glass: {
      label: "Glass beads, bangles and blown glass",
      chapters: [["70", "Glass and glassware"]],
      marks: ["craftmark"]
    },
    painting: {
      label: "Paintings, scrolls and folk art",
      chapters: [["97", "Works of art and collectors' pieces"]],
      marks: ["craftmark"]
    },
    other: {
      label: "Another craft",
      chapters: [],
      marks: ["craftmark"]
    }
  };

  // Income-tax Rules 2026, from 1 April 2026: Form 93 (Indian individual, including a proprietor) and Form 94 (Indian
  // company, firm, LLP, HUF, trust, association) replace Form 49A. Secondary sources only (businesstoday.in, taxguru.in,
  // checked 22 December 2026); no official page with these numbers could be opened, hence the online-service advice.
  function panForm(p) {
    return (p.entity === "group"
      ? "Apply in Form 94, the form for an Indian company, firm, society, trust or other entity"
      : "Apply in Form 93, the form for an Indian individual, which covers a proprietor") +
      " (Income-tax Rules 2026; it replaced Form 49A on 1 April 2026). Applying online through the official PAN service picks the right form for you.";
  }

  /* ---------- the roadmap ---------- */

  var STAGES = [
    { id: "exist", title: "1 · Prove the unit exists", blurb: "The identity papers every later step asks for." },
    { id: "tax", title: "2 · Get the tax position right", blurb: "Whether GST actually applies to you, and what goes on an invoice." },
    { id: "handmade", title: "3 · Prove it is handmade", blurb: "Marks and registrations that let a buyer tell your work from a machine copy." },
    { id: "beyond", title: "4 · Sell beyond your State", blurb: "Only once a marketplace or an export order is actually in view." }
  ];

  function has(list, x) { return list.indexOf(x) !== -1; }

  var STEPS = [
    {
      id: "pan", stage: "exist", title: "PAN for the enterprise",
      authority: "Income Tax Department", portalName: "incometax.gov.in",
      portal: "https://www.incometax.gov.in/",
      what: "A permanent account number in the name the business trades under. A proprietor uses their own PAN.",
      fee: "A fee applies — check current rules",
      rule: "Udyam registration requires the enterprise's PAN, so this comes first (Ministry of MSME notification S.O. 2119(E) dated 26 June 2020).",
      docs: ["Aadhaar card", "Proof of date of birth", "Passport-size photograph"],
      decide: function (p) {
        if (p.hasPan) return { status: "done", because: [{ text: "You already have a PAN." }] };
        return { status: "required", because: [{ text: "Udyam registration, a bank account and GST all ask for a PAN, so nothing else can start without it. " + panForm(p) }] };
      }
    },
    {
      id: "aadhaar", stage: "exist", title: "Aadhaar, with a mobile number linked",
      authority: "Unique Identification Authority of India", portalName: "uidai.gov.in",
      portal: "https://uidai.gov.in/",
      what: "Udyam and PM Vishwakarma both verify you with a one-time password sent to the mobile number linked to your Aadhaar.",
      fee: "No fee for linking a mobile number at an enrolment centre — check current rules",
      rule: "Udyam registration is keyed to the Aadhaar number of the proprietor, or of the managing partner or authorised signatory for other forms of organisation (Ministry of MSME notification S.O. 2119(E) dated 26 June 2020).",
      docs: ["Aadhaar card", "Mobile phone linked to that Aadhaar"],
      decide: function (p) {
        if (p.hasAadhaar) return { status: "done", because: [{ text: "You already have Aadhaar." }] };
        return { status: "required", because: [{ text: "Without an Aadhaar-linked mobile number the Udyam form cannot send you the one-time password it needs." }] };
      }
    },
    {
      id: "udyam", stage: "exist", title: "Udyam registration",
      authority: "Ministry of Micro, Small and Medium Enterprises", portalName: "udyamregistration.gov.in",
      portal: "https://udyamregistration.gov.in/",
      what: "A free, self-declared registration that gives your unit a permanent Udyam number and classifies it as micro, small or medium. It is the single document that later schemes, buyers and banks ask for.",
      fee: "No fee. Any site charging you for Udyam is not the Government portal.",
      rule: "Ministry of MSME notification S.O. 2119(E) dated 26 June 2020 — classification of an enterprise by investment in plant and machinery and by turnover, and the Udyam registration process.",
      docs: ["Aadhaar of the proprietor or authorised signatory", "PAN of the enterprise", "Bank account number and IFSC", "NIC activity code for what you make", "Number of people working with you", "Investment in tools, plant and machinery", "Turnover for the last financial year"],
      decide: function (p) {
        if (p.have.udyam) return { status: "done", because: [{ text: "You already hold a Udyam registration. Keep the turnover and investment figures on it up to date." }] };
        var because = [{ text: "This is the first step for every artisan going formal: it is free, self-declared, and is what proves you are an MSME to banks, buyers and schemes." }];
        if (!p.hasPan) because.push({
          text: "You have no PAN yet. The Udyam Assist Platform exists for informal micro enterprises without PAN or GST: a designated agency such as a bank or non-banking finance company files for you and you are issued a certificate. Ask the branch you bank with.",
          rule: "Udyam Assist Platform, Ministry of MSME — route for informal micro enterprises; confirm the current list of designated agencies."
        });
        if (p.entity === "group") because.push({
          text: "For a self-help group, society, co-operative or producer company it is the authorised signatory's Aadhaar and the entity's own PAN that go on the form."
        });
        return { status: "required", because: because };
      }
    },
    {
      id: "vishwakarma", stage: "exist", title: "PM Vishwakarma registration",
      authority: "Ministry of Micro, Small and Medium Enterprises", portalName: "pmvishwakarma.gov.in",
      portal: "https://pmvishwakarma.gov.in/",
      what: "A central scheme for artisans and craftspeople who work with their hands and tools in traditional trades. Registration gives a certificate and an identity card, and is the gateway to the scheme's skill, toolkit and credit support.",
      fee: "No fee stated for registration — check current rules",
      rule: "PM Vishwakarma, a Central Sector Scheme of the Ministry of MSME for artisans in traditional trades. The scheme covers a defined list of trades (carpenter, blacksmith, goldsmith, potter, cobbler, tailor, basket and mat maker, doll and toy maker, stone carver and others) — confirm your trade is on the current list.",
      docs: ["Aadhaar with a linked mobile number", "Bank account details", "Family and ration-card details"],
      decide: function (p) {
        if (p.have.vishwakarma) return { status: "done", because: [{ text: "You are already registered under PM Vishwakarma." }] };
        if (p.entity === "group") return {
          status: "optional",
          because: [{ text: "The scheme registers individual artisans, not groups. Your members can each register in their own name if their trade is on the list." }]
        };
        return {
          status: "recommended",
          because: [{ text: "You work as " + (p.entity === "individual" ? "an individual artisan" : "a proprietor") + " in a craft trade, which is who this scheme is for. Registration runs through a Common Service Centre and is verified in stages by your local body and the district committee, so start it early." }]
        };
      }
    },
    {
      id: "bank", stage: "exist", title: "A bank account in the enterprise's name",
      authority: "Your bank", portalName: "",
      portal: "",
      what: "Udyam asks for it, marketplaces pay into it, and scheme money is released to it. Keeping craft income out of the household account is also what makes a turnover figure provable.",
      fee: "Varies by bank — check current rules",
      rule: "Udyam registration asks for the enterprise's bank account number and IFSC (Ministry of MSME notification S.O. 2119(E) dated 26 June 2020); marketplaces and schemes settle into it.",
      docs: ["PAN of the enterprise", "Udyam registration certificate", "Address proof for the workshop or shop", "GST certificate, if you are registered"],
      decide: function () {
        return { status: "recommended", because: [{ text: "Every later step pays into or verifies this account, and a separate account is the simplest way to show what you actually sold." }] };
      }
    },
    {
      id: "shops", stage: "exist", title: "State shop and establishment registration, and any local trade licence",
      authority: "Your State labour department and municipality or panchayat", portalName: "",
      portal: "",
      what: "If you have a workshop or a shop, your State and your local body may require it to be registered. Some States exempt the smallest units and some do not.",
      fee: "Set by the State — check current rules",
      rule: "Each State has its own Shops and Establishments Act, and local bodies issue trade licences under their own municipal law. The coverage, the exemptions, the fee and the renewal period all differ by State, so this one cannot be answered from a national rule.",
      docs: ["Address proof for the premises", "Owner's consent letter or rent agreement", "PAN and Aadhaar", "List of people working there"],
      decide: function (p) {
        return {
          status: p.entity === "individual" ? "optional" : "recommended",
          because: [{ text: p.entity === "individual"
            ? "A one-person craft workshop is exempt in some States and not in others — ask your local body before assuming either way."
            : "You have people working with you, which is usually what brings a unit inside the State's Shops and Establishments Act." }]
        };
      }
    }
  ];

  /* stage 2 — tax */
  STEPS.push(
    {
      id: "gst", stage: "tax", title: "GST registration",
      authority: "Central Board of Indirect Taxes and Customs, through your State", portalName: "gst.gov.in",
      portal: "https://www.gst.gov.in/",
      what: "Registration in Form GST REG-01 gives you a GSTIN. Once registered you must raise tax invoices, charge tax and file returns, whether or not you cross a threshold again.",
      fee: "No fee for registering on the GST portal. A consultant's charge is their fee, not the Government's.",
      rule: "CGST Act, 2017 — s.22 (liability by turnover), s.23 (persons not liable), s.24 (compulsory cases) and s.25 (procedure).",
      docs: ["PAN of the enterprise", "Aadhaar of the proprietor or authorised signatory", "Passport-size photograph", "Proof of the place of business — electricity bill, property tax receipt, or rent agreement with the owner's consent letter", "Bank account proof — cancelled cheque or first page of the passbook"],
      decide: function (p, ctx) {
        var g = ctx.gst;
        if (g.already) {
          return {
            status: "done",
            because: g.triggers.length
              ? g.triggers.concat([{ text: "You are registered, and the grounds above mean you need to stay registered." }])
              : [{ text: "You are registered. Nothing in your answers makes registration compulsory, so this is a voluntary registration — you can keep it for the input credit and the buyers who insist on a GSTIN, but the filing duties come with it." }]
          };
        }
        if (g.status === "required") return { status: "required", because: g.triggers, notes: g.reliefs };
        if (g.status === "check") return { status: "check", because: g.triggers, notes: g.reliefs };
        return {
          status: "soon",
          because: [{
            text: "Nothing in your answers makes registration compulsory. Your turnover of " + formatMoney(p.turnover) +
              " leaves " + formatMoney(g.headroom) + " before the " + describeMoney(g.limit) + " threshold for " + thresholdLabel(p) + ".",
            rule: "CGST Act, 2017 s.22 — the amount is set by notification and differs by State, so it is an editable field here"
          }],
          notes: g.reliefs
        };
      }
    },
    {
      id: "hsn", stage: "tax", title: "HSN code for each product you sell",
      authority: "Harmonized System, used by GST and by Customs", portalName: "gst.gov.in",
      portal: "https://www.gst.gov.in/",
      what: "The code that tells GST and Customs what your product is. It sets the tax rate, it goes on every invoice, and a buyer or marketplace will ask for it before they ask for anything else.",
      fee: "No fee — look it up on the GST portal's HSN search",
      rule: "The number of HSN digits a tax invoice must carry is set by notification under the CGST Rules, 2017 — four digits up to a notified turnover and six above it. The turnover line is an editable field here; check current rules.",
      docs: ["A written list of every product you sell, with the material and how it is made"],
      decide: function (p, ctx) {
        var because = [{
          text: "On your turnover of " + formatMoney(p.turnover) + " an invoice would carry " + ctx.hsn +
            " HSN digits (the line you entered is " + describeMoney(p.hsnSix) + ")."
        }];
        var ch = ctx.craft.chapters;
        if (ch.length) because.push({
          text: "For " + ctx.craft.label.toLowerCase() + " the code most often begins in chapter " +
            ch.map(function (c) { return c[0] + " (" + c[1] + ")"; }).join(", or chapter ") +
            ". The chapter is only the first two digits — confirm the full code for your exact product with the GST portal's HSN search or your buyer.",
          rule: "Harmonized System chapter headings — the chapter is stable, the full eight-digit code is product-specific and is not guessed here."
        });
        if (ctx.craft.note) because.push({ text: ctx.craft.note, rule: "Bureau of Indian Standards hallmarking rules — check current rules" });
        return { status: (ctx.gst.status === "required" || ctx.gst.already) ? "required" : "recommended", because: because };
      }
    },
    {
      id: "lut", stage: "tax", title: "Letter of Undertaking, to export without paying IGST",
      authority: "GST portal", portalName: "gst.gov.in",
      portal: "https://www.gst.gov.in/",
      what: "Filed once for a financial year. Without it an exporter has to pay integrated tax on the export and then claim it back, which ties up money a small unit does not have.",
      fee: "No fee",
      rule: "Rule 96A of the CGST Rules, 2017 — export without payment of integrated tax under a Letter of Undertaking in Form GST RFD-11.",
      docs: ["GSTIN and portal login", "Two witnesses with name, address and occupation", "Last year's Letter of Undertaking, if you filed one"],
      decide: function (p, ctx) {
        if (!p.exports) return { status: "skip", because: [{ text: "You are not exporting, so there is nothing to undertake." }] };
        var because = [{ text: "You export, so the choice is a Letter of Undertaking now or integrated tax paid up front and refunded later." }];
        if (!ctx.gst.already && ctx.gst.status !== "done") because.push({ text: "File it after your GST registration comes through — the form lives inside the GST portal login." });
        return { status: "required", because: because };
      }
    }
  );

  /* stage 3 — proving it is handmade */

  var MARKS = {
    "handloom-mark": {
      title: "Handloom Mark",
      forWhat: "handwoven textiles",
      authority: "Ministry of Textiles", portalName: "texmin.gov.in", portal: "https://texmin.gov.in/",
      what: "A label a buyer can look for that says the cloth was woven on a handloom and not on a powerloom.",
      rule: "Handloom Mark, a certification scheme of the Ministry of Textiles that a product is handwoven. It is a scheme and not a statute, so it is voluntary — confirm the current application route and fee.",
      docs: ["Proof you weave on a handloom — loom details, weaver or co-operative membership", "Udyam registration certificate", "Product samples"]
    },
    "india-handloom": {
      title: "India Handloom Brand",
      forWhat: "handwoven products that meet a defined quality standard",
      authority: "Ministry of Textiles", portalName: "texmin.gov.in", portal: "https://texmin.gov.in/",
      what: "A step above the Handloom Mark: it certifies handwoven and defect-free against a product standard, and is aimed at buyers paying a premium.",
      rule: "India Handloom Brand, a Ministry of Textiles certification of handwoven products meeting a defined quality standard. Voluntary — confirm the current product categories and testing requirements.",
      docs: ["Handloom Mark registration, if you hold it", "Product samples for testing", "Udyam registration certificate"]
    },
    "silk-mark": {
      title: "Silk Mark",
      forWhat: "pure natural silk",
      authority: "Silk Mark Organisation of India, set up by the Central Silk Board", portalName: "silkmarkindia.com", portal: "https://silkmarkindia.com/",
      what: "A hologram label certifying the product is pure natural silk. It is what lets you answer the one question every silk buyer asks.",
      rule: "Silk Mark, a certification scheme of the Silk Mark Organisation of India under the Central Silk Board, certifying pure natural silk. Voluntary — confirm the current membership and label fees.",
      docs: ["Membership application to the Silk Mark Organisation", "Product samples for testing", "Udyam registration certificate", "GSTIN, if registered"]
    },
    "craftmark": {
      title: "Craftmark",
      forWhat: "handicraft made by a recognised craft process",
      authority: "All India Artisans and Craftworkers Welfare Association (AIACA) — not a Government body", portalName: "craftmark.org", portal: "https://craftmark.org/",
      what: "A non-government certification that a product is genuine Indian handicraft, made by a listed craft process. Useful with retail and export buyers who want a third party to vouch for the process.",
      rule: "Craftmark, a voluntary certification run by AIACA, a non-governmental association. It carries no statutory force — it is a buyer-facing assurance about the craft process.",
      docs: ["Description of the craft process, step by step", "Proof the work is done by hand — photographs, artisan list", "Udyam registration certificate"]
    }
  };

  Object.keys(MARKS).forEach(function (id) {
    var m = MARKS[id];
    STEPS.push({
      id: "mark-" + id, stage: "handmade", title: m.title,
      authority: m.authority, portalName: m.portalName, portal: m.portal,
      what: m.what, fee: "check current rules", rule: m.rule, docs: m.docs,
      decide: function (p, ctx) {
        if (!has(ctx.craft.marks, id)) return {
          status: "skip",
          because: [{ text: "This mark is for " + m.forWhat + ", which is not what you make." }]
        };
        return {
          status: ctx.selling ? "recommended" : "optional",
          because: [{
            text: ctx.selling
              ? "You are selling to buyers who cannot watch you work, so a mark is how they tell your piece from a machine copy."
              : "Worth doing once you sell outside your own circle of customers — it costs money and testing time, so there is no hurry while you sell face to face."
          }]
        };
      }
    });
  });

  STEPS.push(
    {
      id: "gi", stage: "handmade", title: "Authorised user of a registered geographical indication",
      authority: "Geographical Indications Registry, Office of the Controller General of Patents, Designs and Trade Marks", portalName: "ipindia.gov.in",
      portal: "https://ipindia.gov.in/",
      what: "If your craft already has a registered GI and you produce it inside the defined area, you can be entered on the register as an authorised user. That is what lets you lawfully put the GI name on your goods.",
      fee: "A fee applies — check current rules",
      rule: "Geographical Indications of Goods (Registration and Protection) Act, 1999 — a geographical indication is registered by an association of producers or an organisation representing them, not by an individual. An individual producer in the defined area joins the register as an authorised user under s.17.",
      docs: ["The registration number of the GI you are claiming under", "Proof you produce the good inside the defined geographical area", "Consent or membership of the registered proprietor association", "Identity and address proof"],
      decide: function (p) {
        if (p.giStatus === "no") return {
          status: "skip",
          because: [{ text: "You said your craft has no registered GI covering it. Nothing to join. If a producer association near you is applying for one, that application is theirs to make, not yours — an individual cannot register a GI." }]
        };
        if (p.giStatus === "unknown") return {
          status: "optional",
          because: [{ text: "You are not sure whether a GI covers your craft. Search the GI Registry's register of registered geographical indications for your craft and district before you print the name on a label — using a registered GI name without being an authorised user is an infringement." }]
        };
        return {
          status: "recommended",
          because: [{ text: "A registered GI covers your craft, and you produce it in the area. Becoming an authorised user is what lets you put that name on your goods and is worth more to a buyer than any other label you can get." }]
        };
      }
    },
    {
      id: "trademark", stage: "handmade", title: "Trade mark for your own brand name or logo",
      authority: "Trade Marks Registry, Office of the Controller General of Patents, Designs and Trade Marks", portalName: "ipindia.gov.in",
      portal: "https://ipindia.gov.in/",
      what: "A GI protects the craft's name and belongs to all the producers in the area. A trade mark protects your name, and belongs to you.",
      fee: "A fee applies, and it is lower for an individual or a small enterprise — check current rules",
      rule: "Trade Marks Act, 1999 — registration of a word, logo or label for particular classes of goods. A Udyam registration is what evidences small-enterprise status when claiming the lower fee; check the current fee schedule.",
      docs: ["The word, logo or label you want to register, as an image file", "The class of goods it covers", "Udyam registration certificate, to claim the small-enterprise fee", "Identity proof", "Proof of first use, if you have been selling under the name"],
      decide: function (p, ctx) {
        return {
          status: ctx.selling ? "recommended" : "optional",
          because: [{
            text: ctx.selling
              ? "You sell under your own name on a marketplace or to buyers outside your State, which is exactly where a name gets copied. Register it for the class your goods fall in."
              : "Worth considering once the name starts to carry value. Searching the register before you print labels costs nothing."
          }]
        };
      }
    }
  );

  /* stage 4 — selling beyond the State */
  STEPS.push(
    {
      id: "eco", stage: "beyond", title: "Marketplace seller account",
      authority: "The marketplace you sell on", portalName: "",
      portal: "",
      what: "A marketplace will ask for a GSTIN before it lets you list, or for the enrolment number issued to exempt intra-State sellers of goods. Have the number, the bank account and the HSN codes ready before you start the sign-up.",
      fee: "Marketplace commission and fees are theirs — read the seller agreement",
      rule: "An e-commerce operator required to collect tax at source under CGST Act, 2017 s.52 has to report the supplier it pays, which is why it asks for a GSTIN or an enrolment number before it lets you list.",
      docs: ["GSTIN, or the enrolment number for exempt intra-State sellers of goods", "Bank account in the enterprise's name", "PAN", "HSN code for each listing", "Photographs of the product"],
      decide: function (p, ctx) {
        if (p.eco === "none") return { status: "skip", because: [{ text: "You are not selling through a marketplace." }] };
        var because = [{ text: "You sell " + (p.eco === "goods" ? "goods" : "services") + " through a marketplace, so its sign-up is a gate you have to pass before anything lists." }];
        if (p.eco === "goods" && p.ecoIntrastateOnly && ctx.gst.status === "soon") because.push({
          text: "Because you stay inside your own State and below the threshold, ask the marketplace whether it accepts the enrolment number route instead of a GSTIN. Not every operator does, and some simply require a GSTIN as a matter of their own policy.",
          rule: "Exemption notified under CGST Act, 2017 s.23(2) for intra-State suppliers of goods through an e-commerce operator — check current rules"
        });
        return { status: "required", because: because };
      }
    },
    {
      id: "iec", stage: "beyond", title: "Importer-Exporter Code (IEC)",
      authority: "Directorate General of Foreign Trade", portalName: "dgft.gov.in",
      portal: "https://www.dgft.gov.in/",
      what: "A ten-digit code without which a consignment cannot clear Customs. Applied for online against your PAN.",
      fee: "A fee applies — check current rules",
      rule: "Foreign Trade (Development and Regulation) Act, 1992 s.7 — no person shall export or import goods without an Importer-Exporter Code number allotted by the Director General of Foreign Trade. IEC details have to be confirmed or updated periodically or the code can be deactivated — check current rules.",
      docs: ["PAN of the enterprise", "Aadhaar of the proprietor or authorised signatory", "Cancelled cheque or bank certificate", "Address proof for the premises"],
      decide: function (p) {
        if (!p.exports) return { status: "skip", because: [{ text: "You are not exporting. Take the code when an export order is actually in hand — it is quick." }] };
        if (p.have.iec) return { status: "done", because: [{ text: "You already hold an IEC. Confirm the details on the DGFT portal once a year so it is not deactivated." }] };
        return { status: "required", because: [{ text: "You export, and no consignment clears Customs without this code." }] };
      }
    },
    {
      id: "adcode", stage: "beyond", title: "Bank AD code, registered at the port you ship from",
      authority: "Your bank, then Customs at the port", portalName: "",
      portal: "",
      what: "Your bank issues an authorised-dealer code on its letterhead; it then has to be registered against your IEC at each port or courier hub you ship from, so Customs can match the money to the shipment.",
      fee: "Bank charges vary — check current rules",
      rule: "Customs requires the authorised-dealer code of your bank to be registered against your IEC at the port of export so that export proceeds can be reconciled. The procedure and the paperwork differ by port — check current rules with your customs broker.",
      docs: ["AD code letter from your bank on its letterhead", "IEC certificate", "GST registration certificate", "PAN"],
      decide: function (p) {
        if (!p.exports) return { status: "skip", because: [{ text: "Only needed once you are actually shipping abroad." }] };
        return { status: "required", because: [{ text: "You export. A first shipment is routinely held up at this step because the code was never registered at that particular port — do it before you book the shipment, not after." }] };
      }
    },
    {
      id: "rcmc", stage: "beyond", title: "Registration-cum-Membership Certificate from an export promotion council",
      authority: "Export Promotion Council for Handicrafts (EPCH); handloom exporters are served by the Handloom Export Promotion Council", portalName: "epch.in",
      portal: "https://www.epch.in/",
      what: "Membership of the council for your product line. It is what Foreign Trade Policy benefits are claimed against, and it is also the cheapest way into buyer-seller meets and trade fairs.",
      fee: "A membership fee applies — check current rules",
      rule: "A Registration-cum-Membership Certificate is issued by the export promotion council for the product line and is what Foreign Trade Policy benefits are claimed against. Which council covers your product, and the current fee, change — check current rules.",
      docs: ["IEC certificate", "PAN", "GST registration certificate", "Udyam registration certificate", "Bank certificate"],
      decide: function (p) {
        if (!p.exports) return { status: "skip", because: [{ text: "Only worth it once you export." }] };
        return { status: "recommended", because: [{ text: "You export handicraft or handloom goods, which is precisely what these councils exist for. It is not compulsory to export, but Foreign Trade Policy benefits are claimed against it." }] };
      }
    }
  );

  /* ---------- putting the plan together ---------- */

  var STATUS = {
    done: { label: "Already done", rank: 5 },
    required: { label: "Required", rank: 1 },
    check: { label: "Required unless exempt — confirm", rank: 1 },
    soon: { label: "Not yet — watch the line", rank: 3 },
    recommended: { label: "Recommended", rank: 2 },
    optional: { label: "Optional", rank: 4 },
    skip: { label: "Not needed for you", rank: 6 }
  };

  function plan(p) {
    var ctx = {
      gst: gstVerdict(p),
      craft: CRAFTS[p.craft] || CRAFTS.other,
      hsn: hsnDigits(p),
      selling: p.eco !== "none" || p.interstate || p.exports
    };
    var steps = STEPS.map(function (s) {
      var d = s.decide(p, ctx) || {};
      if (!STATUS[d.status]) throw new Error("step " + s.id + " returned an unknown status: " + d.status);
      // Every reason shown to a user carries a rule; the step's own rule is the default.
      var because = (d.because || []).map(function (b) {
        return { text: b.text, rule: b.rule || s.rule };
      });
      return {
        id: s.id, stage: s.stage, title: s.title, authority: s.authority,
        portal: s.portal, portalName: s.portalName, what: s.what, fee: s.fee,
        rule: s.rule, docs: s.docs || [],
        status: d.status, rank: STATUS[d.status].rank,
        statusLabel: STATUS[d.status].label,
        because: because, notes: d.notes || []
      };
    });
    return {
      profile: p, ctx: ctx, stages: STAGES, steps: steps,
      checklist: checklist(steps), summary: summary(steps)
    };
  }

  // One checklist, deduplicated, for the steps that are actually on your path.
  function checklist(steps) {
    var seen = Object.create(null);
    var out = [];
    steps.forEach(function (s) {
      if (s.status !== "required" && s.status !== "recommended" && s.status !== "check") return;
      s.docs.forEach(function (d) {
        var key = d.toLowerCase();
        if (!seen[key]) {
          seen[key] = { doc: d, forSteps: [] };
          out.push(seen[key]);
        }
        if (seen[key].forSteps.indexOf(s.title) === -1) seen[key].forSteps.push(s.title);
      });
    });
    // The paper asked for most often is the one to fetch first.
    out.sort(function (a, b) { return b.forSteps.length - a.forSteps.length; });
    return out;
  }

  function summary(steps) {
    var counts = { done: 0, required: 0, check: 0, soon: 0, recommended: 0, optional: 0, skip: 0 };
    steps.forEach(function (s) { counts[s.status] += 1; });
    return counts;
  }

  function stepsForStage(planned, stageId) {
    return planned.steps.filter(function (s) { return s.stage === stageId; });
  }

  var api = {
    MAX_MONEY: MAX_MONEY,
    SUPPLIES: SUPPLIES, ECO: ECO, ENTITY: ENTITY, CRAFTS: CRAFTS, MARKS: MARKS,
    STAGES: STAGES, STEPS: STEPS, STATUS: STATUS,
    DEFAULT_PROFILE: DEFAULT_PROFILE, DEFAULT_RULES: DEFAULT_RULES,
    parseMoney: parseMoney, formatMoney: formatMoney, describeMoney: describeMoney, groupIndian: groupIndian,
    parseProfile: parseProfile, thresholdFor: thresholdFor, thresholdLabel: thresholdLabel,
    gstTriggers: gstTriggers, gstReliefs: gstReliefs, gstVerdict: gstVerdict, hsnDigits: hsnDigits,
    plan: plan, checklist: checklist, summary: summary, stepsForStage: stepsForStage
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArtisanNav = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

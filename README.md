# India Artisan Formalization Navigator

A free, single-page tool for Indian artisans and micro craft units going formal. Answer a few
questions about your craft, your turnover and how you sell, and it lays out **which registrations
you actually need, in what order** — Udyam, GST (and whether GST is required at all yet), HSN codes,
a geographical indication or craft mark, and the export codes — with **the rule each verdict came
from** and one deduplicated checklist of papers to carry.

Part of **[Open MSME](https://sreenivas-sadhu-prabhakara.github.io/openmsme/)**, open-source tools
for micro and small businesses in India and the Philippines.

Live: <https://sreenivas-sadhu-prabhakara.github.io/india-artisan-formalization-navigator/>

## What it does

Nineteen registrations, grouped into four stages, each marked **Required**, **Recommended**,
**Not yet**, **Optional**, **Already done** or **Not needed for you** against your answers:

1. **Prove the unit exists** — PAN, Aadhaar, **Udyam registration** (free, self-declared; the
   Udyam Assist Platform route is named if you have no PAN), **PM Vishwakarma**, a bank account in
   the enterprise's name, and State shop-and-establishment registration.
2. **Get the tax position right** — a **GST verdict**, an **HSN** step that names the Harmonized
   System chapter your craft's code usually begins in and how many digits your invoice carries, and
   a Letter of Undertaking if you export.
3. **Prove it is handmade** — authorised-user status on a registered **geographical indication**,
   the **Handloom Mark**, **India Handloom Brand**, **Silk Mark** and **Craftmark** (only the ones
   that fit your craft), and a **trade mark** for your own name.
4. **Sell beyond your State** — marketplace seller account, **Importer-Exporter Code**, the bank
   **AD code** registered at the port you actually ship from, and an export promotion council
   membership.

The question it is really built to answer is **when GST is actually required**. Registration is
compulsory on named grounds whatever the turnover — an export, inter-State supply of goods, selling
goods through a marketplace beyond your own State — and otherwise only once turnover passes the
threshold. Below that line, with none of those grounds, the tool says so and shows how much room is
left. Where an exemption is doing the work (intra-State marketplace sales of goods, services through
a marketplace, inter-State services, and inter-State sales of listed handicrafts within the
registration limit) it states the exemption as a condition to confirm, not as a conclusion. For the
handicraft case the verdict reads "Required unless the handicraft exemption applies".

Every reason the page shows carries the rule behind it. That is enforced by a test, not by habit.

## Who it's for

Informal Indian artisans and micro craft units — weavers, potters, metalworkers, carvers, bamboo and
cane workers, jewellers, painters — who want to sell on a marketplace, supply a buyer who asks for a
GSTIN, or export, and who are being quoted a fee for registrations they may not need yet.

## The named rules it implements

| Rule | Where it is used |
|---|---|
| **CGST Act, 2017 s.22** — liability to register on turnover | The GST threshold test. The amounts are set by notification and differ by State, so they are editable fields |
| **CGST Act, 2017 s.23** — persons not liable to register | The exemptions shown as conditions to confirm |
| **CGST Act, 2017 s.24** — compulsory registration whatever the turnover | Inter-State supply of goods; supply through an e-commerce operator |
| **Notification 3/2018-Integrated Tax, 22 October 2018** (replacing 8/2017) — inter-State sellers of listed handicraft or hand-made goods exempt from registration within the s.22(1) limit, with a PAN and an e-way bill. Text: <https://taxguru.in/?p=661103>, read 22 December 2026. The product list it refers to (21/2018-Central Tax (Rate)) was replaced in September 2025 and no 2026 confirmation was found | Inter-State goods within the services (s.22(1)) limit: "Required unless exempt — confirm", with the conditions listed. Marketplace sales are not covered by it |
| **Income-tax Rules 2026**, from 1 April 2026 — PAN application in Form 93 (Indian individual, including a proprietor) or Form 94 (Indian company, firm, LLP, HUF, trust, association), replacing Form 49A. Sources, read 22 December 2026: <https://www.businesstoday.in/personal-finance/tax/story/new-income-tax-act-2025-explained-12-key-tax-forms-changing-from-april-1-2026-530661-2026-05-10>, <https://taxguru.in/income-tax/old-vs-new-income-tax-forms-mapping-commonly-used-form.html> (secondary sources; confirm on incometax.gov.in) | The PAN step, by business type; it also says the official online PAN service picks the form |
| **CGST Act, 2017 s.25** — procedure; registration in Form GST REG-01 | The GST step and its document list |
| **CGST Act, 2017 s.52** — tax collected at source by an e-commerce operator | Why a marketplace asks for a GSTIN or an enrolment number |
| **IGST Act, 2017 s.7(5)** — supply in the course of export is an inter-State supply | Why an exporter registers whatever the turnover |
| **Rule 96A, CGST Rules, 2017** — export without payment of integrated tax under a Letter of Undertaking in Form GST RFD-11 | The LUT step |
| **HSN digits on a tax invoice**, set by notification under the CGST Rules, 2017 | Four digits or six, against an editable turnover line |
| **Ministry of MSME notification S.O. 2119(E) dated 26 June 2020** — classification of an enterprise and the Udyam registration process | Udyam, and why PAN and Aadhaar come first |
| **Udyam Assist Platform**, Ministry of MSME | The route for an informal micro enterprise without PAN or GST |
| **PM Vishwakarma**, Central Sector Scheme of the Ministry of MSME | The artisan registration step |
| **Geographical Indications of Goods (Registration and Protection) Act, 1999 s.17** — authorised user | Why an individual artisan joins a GI rather than registering one |
| **Trade Marks Act, 1999** | The trade mark step |
| **Foreign Trade (Development and Regulation) Act, 1992 s.7** — Importer-Exporter Code | The IEC step |
| **Handloom Mark** and **India Handloom Brand**, Ministry of Textiles | Textile craft marks |
| **Silk Mark**, Silk Mark Organisation of India under the Central Silk Board | Silk craft mark |
| **Craftmark**, AIACA — a non-governmental certification, flagged as such | Handicraft process mark |
| **Harmonized System chapter headings** | The two-digit chapter named per craft; the full code is never guessed |

Rules the tool deliberately does **not** state as fact: the GST registration thresholds, the
turnover line for six HSN digits, the list of lower-threshold (special category) States, every fee,
and the current list of PM Vishwakarma trades. These change, differ by State, or are set by
notification — each one is an editable field or an explicit **"check current rules"** instruction.

## Install and run

A static page. No build step, no dependencies, no network calls — open `index.html`, or serve the
folder:

```sh
git clone https://github.com/Sreenivas-Sadhu-Prabhakara/india-artisan-formalization-navigator.git
cd india-artisan-formalization-navigator
python3 -m http.server 20376
```

Then visit <http://localhost:20376/>.

Tests (Node 18 or newer, no install needed):

```sh
node --test
```

The decision logic lives in `assets/navigator.js` as a dependency-free module that works both as a
browser global and under `require()`; `assets/app.js` only moves strings between the form and the
page. Money is handled in **integer paise as BigInt** throughout — turnover and thresholds are never
binary floats.

## Scope and accuracy

This is **guidance to help you prepare**, and to stop you paying for registrations you do not need
yet. It is **not legal, tax or financial advice**. Confirm every threshold, fee and eligibility
condition on the official portal, or with an adviser you choose, before acting.

What it does **not** do:

- It does not file anything, and it does not talk to any portal. Nothing you type leaves the page:
  no server, no account, no storage, no analytics.
- It does not check any register. It cannot tell you whether a geographical indication covers your
  craft, whether your trade is on the current PM Vishwakarma list, or whether your State carries the
  lower GST threshold — it asks you, and tells you where to check.
- It does not give you an **HSN code**. It names the two-digit Harmonized System chapter the code
  usually begins in for your craft; the full eight-digit code is product-specific.
- It does not tell you your **GST rate**, compute tax, or compare the composition scheme with
  regular registration.
- It does not cover income tax, FSSAI for craft food products, labour law beyond naming the State
  shop-and-establishment requirement, or the credit, subsidy and tender benefits that follow
  registration.
- Turnover is taken as one annual figure, which is how the thresholds read. Your own aggregate
  turnover under GST may include supplies you have not counted here.
- Fees and thresholds shipped with the tool are **prefilled defaults so it has something to compute
  with**, not a statement of today's law. Correct them in the editable fields.

MIT licensed.

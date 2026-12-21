/* =====================================================================
   SEO / GEO helpers used by build.mjs
   - <head> canonical / hreflang / OpenGraph / Twitter
   - Schema.org JSON-LD (ResearchOrganization, Person, ScholarlyArticle)
   - Google Scholar citation_* meta tags
   - sitemap.xml, robots.txt, llms.txt
   Everything derives from content.mjs — no separate data to maintain.
   ===================================================================== */
import { site, pages, publications, members, researchAreas, courseMIE, contactInfo } from "./content.mjs";

const BASE = site.url;                       // https://bbl.stdbioelec.com
const LANGS = ["en", "ko"];
const LOCALE = { en: "en_US", ko: "ko_KR" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const strip = (s) => String(s).replace(/<[^>]+>/g, "");
const doiUrl = (p) => (p.doi ? `https://doi.org/${p.doi}` : null);
const isPatent = (p) => p.topics.includes("patent");
const pageUrl = (lang, file) => `${BASE}/${lang}/${file}`;
const ld = (obj) =>
  `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

/* ---------- <head>: canonical, hreflang, OpenGraph, Twitter ---------- */
export function seoHead(lang, title, desc, file) {
  const other = lang === "en" ? "ko" : "en";
  const url = pageUrl(lang, file);
  return [
    `<link rel="canonical" href="${url}">`,
    `<link rel="alternate" hreflang="${lang}" href="${url}">`,
    `<link rel="alternate" hreflang="${other}" href="${pageUrl(other, file)}">`,
    `<link rel="alternate" hreflang="x-default" href="${pageUrl("en", file)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:site_name" content="${esc(site.nameFull[lang])}">`,
    `<meta property="og:locale" content="${LOCALE[lang]}">`,
    `<meta property="og:locale:alternate" content="${LOCALE[other]}">`,
    `<meta name="twitter:card" content="summary">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`,
  ].join("\n");
}

/* ---------- Publication links: DOI / patent / stdbioelec detail ---------- */
export function pubLinks(p, readMore = "Read more") {
  const doi = doiUrl(p);
  const primary = doi || p.url || null;
  const a = (href, label) => `<a class="pub__more" href="${href}" target="_blank" rel="noopener">${label} ↗</a>`;
  const parts = [];
  if (p.link) parts.push(a(p.link, readMore));
  if (doi) parts.push(a(doi, "DOI"));
  else if (p.url) parts.push(a(p.url, "Google Patents"));
  return { primary, html: parts.join(" ") };
}

/* ---------- JSON-LD ---------- */
const PI = members.pi;
const personPI = () => ({
  "@type": "Person",
  "@id": `${BASE}/#pi`,
  name: PI.name,
  alternateName: PI.nameKo,
  jobTitle: "Associate Professor of Nano-Bioengineering",
  email: `mailto:${site.piEmail}`,
  affiliation: { "@id": `${BASE}/#org` },
  identifier: { "@type": "PropertyValue", propertyID: "ORCID", value: "0000-0001-9423-6169", url: site.orcid },
  sameAs: [site.scholar, site.orcid, site.linkedin],
});

export function orgJsonLd(lang, withPerson) {
  const org = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ResearchOrganization",
        "@id": `${BASE}/#org`,
        name: site.nameFull[lang],
        alternateName: [site.nameFull.en, site.nameFull.ko, site.nameShort],
        url: `${BASE}/`,
        description: site.tagline[lang],
        email: site.labEmail,
        inLanguage: ["en", "ko"],
        parentOrganization: {
          "@type": "CollegeOrUniversity",
          name: lang === "en" ? "Incheon National University" : "인천대학교",
          department: { "@type": "Organization", name: site.dept[lang] },
        },
        address: {
          "@type": "PostalAddress",
          streetAddress: "119 Academy-ro, Yeonsu-gu",
          addressLocality: "Incheon",
          postalCode: "22012",
          addressCountry: "KR",
        },
        founder: { "@id": `${BASE}/#pi` },
        knowsAbout: ["DNA data storage", "DNA computing", "Bioelectronics", "Biooptics", "Electric-field DNA synthesis", "Molecular diagnostics", "Carbon nanotube composites", "Liquid-metal electronics"],
        sameAs: [site.scholar, site.linkedin, site.spinoff],
      },
      personPI(),
    ],
  };
  return ld(org);
}

function parseVenue(venue) {
  const v = venue.replace(/\s+—\s+.*$/, "");
  const m = v.match(/^(.+?)(?:\s+(\d+)(?:\((.+?)\))?)?(?:,\s*(.+))?$/);
  return { journal: m[1], volume: m[2], issue: m[3], pages: m[4] };
}

function articleLd(p, lang) {
  const authors = strip(p.authors).split(/,\s*/);
  const art = {
    "@type": isPatent(p) ? "CreativeWork" : "ScholarlyArticle",
    name: p.title,
    headline: p.title,
    datePublished: p.year,
    inLanguage: "en",
    author: authors.map((n) => (n === PI.name || n === "Young-Jun Song" ? { "@id": `${BASE}/#pi` } : { "@type": "Person", name: n })),
    publisher: { "@id": `${BASE}/#org` },
    url: p.link || doiUrl(p) || p.url,
    sameAs: [doiUrl(p), p.url, p.link].filter(Boolean),
  };
  if (p.doi) {
    art.identifier = { "@type": "PropertyValue", propertyID: "DOI", value: p.doi };
    art.sameAs = [...new Set(art.sameAs)];
  }
  if (isPatent(p)) {
    art.genre = "Patent";
    art.description = p.venue;
  } else {
    const v = parseVenue(p.venue);
    art.isPartOf = { "@type": "Periodical", name: v.journal };
    if (v.volume) art.volumeNumber = v.volume;
    if (v.issue) art.issueNumber = v.issue;
    if (v.pages) art.pagination = v.pages;
  }
  return art;
}

export function pubsJsonLd(lang, featuredOnly = false) {
  const list = publications.filter((p) => !featuredOnly || p.featured === "Featured").slice(0, featuredOnly ? 6 : undefined);
  return ld({ "@context": "https://schema.org", "@graph": list.map((p) => articleLd(p, lang)) });
}

/* ---------- Google Scholar citation_* meta ----------
   One group per journal article. (Scholar's indexer reads these on article
   pages; the detail pages on stdbioelec.com remain the canonical article URLs.) */
export function citationMeta() {
  const m = (n, v) => `<meta name="${n}" content="${esc(v)}">`;
  return publications
    .filter((p) => !isPatent(p))
    .map((p) => {
      const v = parseVenue(p.venue);
      const [first, last] = (v.pages || "").split(/[–-]/);
      return [
        m("citation_title", p.title),
        ...strip(p.authors).split(/,\s*/).map((a) => m("citation_author", a)),
        m("citation_publication_date", p.year),
        m("citation_journal_title", v.journal),
        v.volume ? m("citation_volume", v.volume) : "",
        v.issue ? m("citation_issue", v.issue) : "",
        first ? m("citation_firstpage", first) : "",
        last ? m("citation_lastpage", last) : "",
        p.doi ? m("citation_doi", p.doi) : "",
        m("citation_abstract_html_url", p.link || doiUrl(p)),
        m("citation_language", "en"),
      ].filter(Boolean).join("\n");
    })
    .join("\n");
}

/* ---------- sitemap.xml ---------- */
export function renderSitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const files = [...pages.map((p) => p.file), courseMIE.file];
  const urls = files.flatMap((file) =>
    LANGS.map((lang) => {
      const alt = [
        ...LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${pageUrl(l, file)}"/>`),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl("en", file)}"/>`,
      ].join("\n");
      const pri = file === "index.html" ? "1.0" : file === "publications.html" ? "0.9" : "0.7";
      return `  <url>\n    <loc>${pageUrl(lang, file)}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${pri}</priority>\n${alt}\n  </url>`;
    }),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${BASE}/</loc>
    <lastmod>${today}</lastmod>
    <priority>1.0</priority>
  </url>
${urls.join("\n")}
</urlset>
`;
}

/* ---------- robots.txt ---------- */
export function renderRobots() {
  const ai = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "Applebot-Extended", "CCBot"];
  return `# ${site.nameFull.en} — ${BASE}
User-agent: *
Allow: /
Disallow: /tools/

# AI / answer-engine crawlers: public research content may be indexed and cited.
${ai.map((a) => `User-agent: ${a}\nAllow: /`).join("\n\n")}

Sitemap: ${BASE}/sitemap.xml
# LLM-readable summary: ${BASE}/llms.txt
`;
}

/* ---------- llms.txt (llmstxt.org) ---------- */
export function renderLlmsTxt() {
  const L = (lang, file, label, note) => `- [${label}](${pageUrl(lang, file)})${note ? `: ${note}` : ""}`;
  const research = researchAreas.map((a) => `- ${a.en.name}: ${a.en.tagline}`).join("\n");
  const pubLine = (p) => {
    const link = p.doi ? doiUrl(p) : p.url;
    const extra = p.link ? ` — detail: ${p.link}` : "";
    return `- [${p.title}](${link}): ${strip(p.authors)}. ${p.venue} (${p.year}).${extra}`;
  };
  return `# ${site.nameFull.en} (BBL)

> ${site.tagline.en}. ${site.nameFull.ko} (${site.nameShort}), ${site.dept.en}, led by Prof. ${PI.name} (${PI.nameKo}). Spin-off: STD BioElec (${site.spinoff}).

The lab develops electric-field-guided DNA data storage, DNA computing, on-chip DNA synthesis, molecular diagnostics, and carbon-nanotube / liquid-metal bioelectronic devices. The site is bilingual (English /en/, 한국어 /ko/). Every paper below links to its DOI; the complete list is on Google Scholar.

## Main pages
${L("en", "index.html", "Home (EN)")}
${L("ko", "index.html", "홈 (KO)")}
${L("en", "research.html", "Research (EN)", "five research thrusts")}
${L("ko", "research.html", "연구 (KO)")}
${L("en", "publications.html", "Publications (EN)", "peer-reviewed papers and patents with DOI links")}
${L("ko", "publications.html", "논문 (KO)")}
${L("en", "teaching.html", "Teaching (EN)")}
${L("en", "members.html", "People (EN)")}
${L("en", "contact.html", "Join & Contact (EN)")}

## Research
${research}

## Publications
${publications.map(pubLine).join("\n")}

## Profiles and related sites
- [Google Scholar — ${PI.name}](${site.scholar})
- [ORCID — ${PI.name}](${site.orcid})
- [LinkedIn](${site.linkedin})
- [STD BioElec (spin-off)](${site.spinoff})

## Contact
- Lab: ${site.labEmail}
- Address: ${contactInfo.addressEn}
`;
}

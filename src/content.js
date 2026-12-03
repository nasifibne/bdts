// Passes, speakers and sponsors are edited in the Google Sheet (tabs: Passes, Speakers, Sponsors)
// and fetched from the Apps Script at FORM_ENDPOINT?content=1. See EDITING-CONTENT.md.
//
// The page renders straight away with the last content this browser saw (or the defaults in
// data.js), then swaps in the sheet's current content when it arrives.
import { useEffect, useState } from 'react';
import { FORM_ENDPOINT, PASSES, PARTNERS, img } from './data.js';

const STORE_KEY = 'bdts-content-v1';

const defaults = () => ({
  passes: PASSES,
  speakers: [],
  sponsors: PARTNERS.flatMap(g =>
    g.logos.map(([file, alt]) => ({ name: alt.replace(/ logo$/, ''), category: g.role, logo: img(file), url: '' }))
  )
});

const https = v => (typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(v) ? v : '');
const text = v => (typeof v === 'string' ? v.trim() : '');

// Keep only well-formed rows, so a typo in the sheet can never break the page.
function clean(c) {
  if (!c || c.ok === false || !Array.isArray(c.passes) || !Array.isArray(c.speakers) || !Array.isArray(c.sponsors)) return null;
  return {
    passes: c.passes
      .filter(p => text(p?.name))
      .map(p => ({
        name: text(p.name),
        price: text(p.price) || 'Price TBA',
        perks: (Array.isArray(p.perks) ? p.perks : []).map(text).filter(Boolean),
        feat: !!p.feat
      })),
    speakers: c.speakers
      .filter(s => text(s?.name))
      .map(s => ({ name: text(s.name), role: text(s.role), org: text(s.org), topic: text(s.topic), photo: https(s.photo) })),
    sponsors: c.sponsors
      .filter(s => text(s?.name))
      .map(s => ({ name: text(s.name), category: text(s.category) || 'Partners', logo: https(s.logo), url: https(s.url) }))
  };
}

function stored() {
  try {
    return clean(JSON.parse(localStorage.getItem(STORE_KEY)));
  } catch {
    return null;
  }
}

let request;
function fetchContent() {
  if (!FORM_ENDPOINT) return Promise.resolve(null);
  request ||= fetch(`${FORM_ENDPOINT}?content=1`)
    .then(r => r.json())
    .then(raw => {
      const c = clean(raw);
      if (c) {
        try {
          localStorage.setItem(STORE_KEY, JSON.stringify(c));
        } catch {
          /* private mode: just don't remember it */
        }
      }
      return c;
    })
    .catch(() => null);
  return request;
}

export function useSiteContent() {
  const [content, setContent] = useState(() => stored() || defaults());
  useEffect(() => {
    let live = true;
    fetchContent().then(c => live && c && setContent(c));
    return () => {
      live = false;
    };
  }, []);
  // An empty Passes tab would leave nobody able to register: fall back to the defaults.
  return content.passes.length ? content : { ...content, passes: PASSES };
}

/** Sponsors grouped by category, in the order categories first appear in the sheet. */
export function groupSponsors(sponsors) {
  const groups = [];
  for (const s of sponsors) {
    let g = groups.find(x => x.category === s.category);
    if (!g) groups.push((g = { category: s.category, items: [] }));
    g.items.push(s);
  }
  return groups;
}

export const initials = name =>
  name
    .split(/\s+/)
    .filter(w => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');

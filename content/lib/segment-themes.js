/**
 * segment-themes — four audience segments, four design dialects.
 *
 * The brand kit is the constant skeleton (light cream, Playfair + Inter,
 * rust/teal/saffron family — I6 holds). Each segment speaks a dialect blended
 * from the design languages explored in content/variations/ (awesome-design-skills):
 * warmth from cafe, structure from bento, glow from cosmic (brutalism stays
 * excluded — it shouts, I8). Distinctive-asset theory (Romaniuk): the skeleton
 * stays recognizable; only the accent moves. Mental availability (Sharp):
 * each segment meets the post in its own light.
 *
 * Every accent color passes WCAG AA on its dialect's cream.
 */
const DIALECTS = {
  'S1-corridor': {
    segment: 'S1 — tech-corridor workers',
    label: 'FOR THE CORRIDOR',
    blend: 'brand × bento (structure, evidence chips) × cosmic (teal depth, restrained to a glow)',
    cream: '#FDFAF3',
    card: 'rgba(253,250,243,0.86)',
    accent: '#134E4A',       // teal — 8.2:1 on cream
    accentSoft: 'rgba(19,78,74,0.25)',
    radius: 28,               // bento's tighter geometry
    veilTop: 0.35, veilBottom: 0.55,
    typeScale: 1.0,
    photo: '1449824913935-59a10b8d2000.jpg',
    hook: 'Your mind is still in the meeting.',
    lead: 'The 4-7-8 breath — five minutes from your desk, two minutes long.',
  },
  'S2-nest': {
    segment: 'S2 — gated-community families',
    label: 'FOR THE NEIGHBOURHOOD',
    blend: 'brand × cafe (warmth, roundness, hospitality as first proof)',
    cream: '#FBF3E6',
    card: 'rgba(251,243,230,0.88)',
    accent: '#7C2D12',       // rust — 8.6:1 on cream
    accentSoft: 'rgba(124,45,18,0.25)',
    radius: 48,               // cafe's generous softness
    veilTop: 0.4, veilBottom: 0.6,
    typeScale: 1.0,
    photo: '1588286840104-8957b019727f.jpg',
    hook: 'School run done. The morning is still yours.',
    lead: 'A class ten minutes from home, while the house is quiet.',
  },
  'S3-newcomer': {
    segment: 'S3 — migrants new to the city',
    label: 'FOR THE NEW IN TOWN',
    blend: 'brand × cafe (welcome) × cosmic (a dawn-gradient warmth — belonging as sunrise)',
    cream: '#FFFBF5',
    card: 'rgba(255,251,245,0.86)',
    accent: '#B45309',       // deep saffron — 4.8:1 on cream
    accentSoft: 'rgba(180,83,9,0.25)',
    radius: 40,
    veilTop: 0.35, veilBottom: 0.58,
    typeScale: 1.0,
    photo: '1545205597-3d9d02c29597.jpg',
    hook: 'New city. Same 6am. New people.',
    lead: 'A mat saved for you, and a room that learns your name.',
  },
  'S4-wise': {
    segment: 'S4 — health-anxious 40+',
    label: 'FOR EVERY BODY',
    blend: 'brand × accessibility-first (the wisest design language is clarity: +15% type, nothing decorative)',
    cream: '#FFFBF5',
    card: 'rgba(255,251,245,0.92)',
    accent: '#7C2D12',       // rust — AAA
    accentSoft: 'rgba(124,45,18,0.25)',
    radius: 36,
    veilTop: 0.45, veilBottom: 0.65,
    typeScale: 1.15,
    photo: '1506126613408-eca07ce68773.jpg',
    hook: 'Your knees have opinions. We listen to them.',
    lead: 'Gentle, guided, at your pace — all bodies, all faiths, every age.',
  },
};

module.exports = { DIALECTS };

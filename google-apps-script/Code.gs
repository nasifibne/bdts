/**
 * BDTS 2027 — registration form → Google Sheet, and the website's editable content.
 *
 * - Registrations are saved to the "Registrations" tab.
 * - Passes (prices), Speakers and Sponsors are read from the tabs of the same
 *   names and shown on the website, so they can be changed without touching code.
 *
 * Paste this whole file into the sheet's Extensions → Apps Script editor,
 * run `setup` once, then Deploy (Execute as: Me · Who has access: Anyone).
 * Setup steps: GOOGLE-SHEET.md · Editing guide: EDITING-CONTENT.md
 */

// ───────── Settings ─────────
const SHEET_NAME = 'Registrations';
const ADMIN_EMAIL = 'bdtourismsummit@gmail.com'; // gets a short note for each registration ('' to turn off)
const SEND_CONFIRMATION = true;                   // email the delegate a confirmation with their reference

// Pass names come from the Passes tab. These two are always offered on the form as well.
// Keep in sync with EXTRA_PASS_OPTIONS / ATTENDEE_TYPES / SESSIONS in src/data.js.
const EXTRA_PASS_OPTIONS = ['Exhibitor', 'Speaker / Sponsor enquiry'];
const DEFAULT_PASSES = ['Visitor Pass', 'Congress Pass', 'VIP Pass']; // used only if the Passes tab is missing
const ATTENDEE_TYPES = [
  'Government Ministry / Agency', 'Development Partner / International Organization', 'Private Sector',
  'Cultural, Heritage & Creative Economy', 'Academia / Research', 'Community Representative',
  'Investor', 'Media', 'Student', 'Other'
];
const INTERESTS = [
  'Policy & Governance', 'Investment & Infrastructure', 'Sustainable Tourism & Community',
  'Skills, Innovation & Digital', 'Business Promotion & Destination Marketing', 'Culture, Heritage & Creative Economy'
];

// Sheet columns: [header, form field]
const COLUMNS = [
  ['Timestamp', null],
  ['Reference', null],
  ['First name', 'first'],
  ['Last name', 'last'],
  ['Email', 'email'],
  ['Phone / WhatsApp', 'phone'],
  ['Organization', 'org'],
  ['Job title', 'title'],
  ['Country', 'country'],
  ['City', 'city'],
  ['Attendee type', 'type'],
  ['Pass', 'pass'],
  ['Areas of interest', 'interest'],
  ['Message', 'msg'],
  ['Wants news', 'news'],
  ['Status', null] // for organisers: e.g. Contacted, Paid, Confirmed
];

// ───────── Web app ─────────

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Honeypot: hidden field that people never fill in, but spam bots do.
    if (data.website) return reply({ ok: true, ref: 'BDTS-000000' });

    const err = validate(data);
    if (err) return reply({ ok: false, error: err.message, field: err.field });

    const ref = 'BDTS-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();

    // Lock so two people submitting at the same moment cannot overwrite each other.
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sheet = getSheet();
      sheet.appendRow(COLUMNS.map(([header, key]) => {
        if (header === 'Timestamp') return new Date();
        if (header === 'Reference') return ref;
        if (header === 'Status') return 'New';
        return clean(data[key]);
      }));
    } finally {
      lock.releaseLock();
    }

    notify(data, ref);
    return reply({ ok: true, ref });
  } catch (ex) {
    console.error(ex);
    return reply({ ok: false, error: 'Something went wrong on our side. Please try again in a few minutes.' });
  }
}

// ?content=1 → the passes, speakers and sponsors for the website (JSON).
// Without it, a short message: handy to check the deployment works.
function doGet(e) {
  if (e && e.parameter && e.parameter.content) {
    try {
      return reply(getContent());
    } catch (ex) {
      console.error(ex);
      return reply({ ok: false });
    }
  }
  return ContentService.createTextOutput('BDTS 2027 registration endpoint is running.');
}

// ───────── Editable website content (Passes · Speakers · Sponsors tabs) ─────────

const CONTENT_TABS = {
  Passes: ['Show', 'Pass name', 'Price', 'Benefits (one per line)', 'Highlight'],
  Speakers: ['Show', 'Name', 'Role / title', 'Organization', 'Photo link', 'Session or topic'],
  Sponsors: ['Show', 'Name', 'Category', 'Logo link', 'Website']
};
const CACHE_KEY = 'site-content-v1';

function getContent() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(CACHE_KEY);
  if (hit) return JSON.parse(hit);

  const content = {
    ok: true,
    passes: readTab('Passes').map(r => ({
      name: r['Pass name'],
      price: r['Price'] || 'Price TBA',
      perks: String(r['Benefits (one per line)'] || '').split(/\r?\n|;/).map(s => s.trim()).filter(Boolean),
      feat: isYes(r['Highlight'])
    })),
    speakers: readTab('Speakers').map(r => ({
      name: r['Name'],
      role: r['Role / title'] || '',
      org: r['Organization'] || '',
      photo: imageLink(r['Photo link']),
      topic: r['Session or topic'] || ''
    })),
    sponsors: readTab('Sponsors').map(r => ({
      name: r['Name'],
      category: r['Category'] || 'Partners',
      logo: imageLink(r['Logo link']),
      url: httpsLink(r['Website'])
    }))
  };
  cache.put(CACHE_KEY, JSON.stringify(content), 300); // 5 minutes; edits in the sheet clear it at once (onEdit)
  return content;
}

/** Rows of a content tab as objects, skipping blank rows and rows whose Show column is "No". */
function readTab(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getDisplayValues();
  const headers = values[0].map(h => String(h).trim());
  const nameCol = CONTENT_TABS[name][1];
  return values.slice(1)
    .map(row => Object.fromEntries(headers.map((h, i) => [h, String(row[i] || '').trim()])))
    .filter(r => r[nameCol] && !/^no$/i.test(r['Show'] || ''));
}

function isYes(v) {
  return /^(yes|y|true|1)$/i.test(String(v || '').trim());
}

function httpsLink(v) {
  const s = String(v || '').trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
}

/** Accepts a normal https image link or a Google Drive share link (file shared as "Anyone with the link"). */
function imageLink(v) {
  const s = String(v || '').trim();
  const drive = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
  if (drive) return 'https://lh3.googleusercontent.com/d/' + drive[1];
  return httpsLink(s);
}

/** Pass names the form accepts: the shown passes in the Passes tab, plus the two enquiry options. */
function allowedPasses() {
  let names = [];
  try {
    names = getContent().passes.map(p => p.name);
  } catch (ex) {
    console.error(ex);
  }
  return (names.length ? names : DEFAULT_PASSES).concat(EXTRA_PASS_OPTIONS);
}

/** Simple trigger: any edit in the spreadsheet refreshes the website content straight away. */
function onEdit() {
  CacheService.getScriptCache().remove(CACHE_KEY);
}

/** Creates the Passes, Speakers and Sponsors tabs with headings and starting rows (only if missing). */
function setupContent() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const starter = {
    Passes: [
      ['Yes', 'Visitor Pass', 'Price TBA', 'Benefits to be announced', 'No'],
      ['Yes', 'Congress Pass', 'Price TBA', 'Benefits to be announced', 'Yes'],
      ['Yes', 'VIP Pass', 'Price TBA', 'Benefits to be announced', 'No']
    ],
    Speakers: [
      ['No', 'Example Speaker (change Show to Yes to display)', 'Keynote Speaker', 'Organization name', '', 'Opening ceremony']
    ],
    Sponsors: [
      ['Yes', 'Parjatan Bichitra', 'Organizer', 'https://bdtourismsummit.com/img/logo-parjatan-bichitra.jpg', ''],
      ['Yes', 'Ministry of Civil Aviation and Tourism', 'Patron & Collaboration', 'https://bdtourismsummit.com/img/logo-mocat.jpg', ''],
      ['Yes', 'Bangladesh Tourism Board', 'Patron & Collaboration', 'https://bdtourismsummit.com/img/logo-btb.jpg', ''],
      ['Yes', 'Bangladesh Parjatan Corporation', 'Patron & Collaboration', 'https://bdtourismsummit.com/img/logo-bpc.jpg', '']
    ]
  };
  const yesNo = SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).build();

  Object.keys(CONTENT_TABS).forEach(name => {
    if (ss.getSheetByName(name)) return;
    const headers = CONTENT_TABS[name];
    const sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    starter[name].forEach(row => sheet.appendRow(row));
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#103F3B').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.getRange(2, 1, 200, 1).setDataValidation(yesNo);
    if (name === 'Passes') sheet.getRange(2, 5, 200, 1).setDataValidation(yesNo);
    sheet.getRange(2, 1, 200, headers.length).setWrap(true).setVerticalAlignment('top');
    sheet.autoResizeColumns(1, headers.length);
  });
  onEdit();
}

// ───────── Helpers ─────────

function validate(d) {
  const required = ['first', 'last', 'email', 'phone', 'org', 'title', 'country', 'type', 'pass'];
  for (const k of required) {
    if (!String(d[k] || '').trim()) return { field: k, message: 'This field is required.' };
    if (String(d[k]).length > 200) return { field: k, message: 'Please keep this under 200 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email).trim())) return { field: 'email', message: 'Please enter a valid email address.' };
  if (String(d.phone).replace(/\D/g, '').length < 7) return { field: 'phone', message: 'Please enter a valid phone number.' };
  if (allowedPasses().indexOf(d.pass) < 0) return { field: 'pass', message: 'Please choose an option.' };
  if (ATTENDEE_TYPES.indexOf(d.type) < 0) return { field: 'type', message: 'Please choose an option.' };
  if (!d.terms) return { field: 'terms', message: 'Please tick this box to continue.' };
  if (String(d.msg || '').length > 2000) return { field: 'msg', message: 'Please keep this under 2000 characters.' };
  return null;
}

/** Text safe to put in a cell: trimmed, and never treated as a formula (=, +, -, @). */
function clean(v) {
  if (v === true) return 'Yes';
  if (v === false) return 'No';
  if (v == null) return '';
  if (Array.isArray(v)) v = v.filter(x => INTERESTS.indexOf(x) >= 0).join(', ');
  const s = String(v).trim().slice(0, 2000);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS.map(c => c[0]));
    sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold').setBackground('#103F3B').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function notify(d, ref) {
  // Email problems must never lose a registration, so failures are only logged.
  try {
    const name = esc(d.first + ' ' + d.last);
    if (SEND_CONFIRMATION && MailApp.getRemainingDailyQuota() > 1) {
      MailApp.sendEmail({
        to: String(d.email).trim(),
        replyTo: 'bdtourismsummit@gmail.com',
        name: 'BDTS 2027',
        subject: 'BDTS 2027 — we received your registration (' + ref + ')',
        htmlBody:
          '<p>Dear ' + name + ',</p>' +
          '<p>Thank you for registering for the <b>Bangladesh Tourism Summit 2027</b> (18–19 January 2027, Dhaka).</p>' +
          '<p>Pass: <b>' + esc(d.pass) + '</b><br>Reference: <b>' + ref + '</b></p>' +
          '<p>Our team will contact you shortly with the next steps.</p>' +
          '<p>Questions? Reply to this email or call 01819224593.</p>'
      });
    }
    if (ADMIN_EMAIL && MailApp.getRemainingDailyQuota() > 0) {
      MailApp.sendEmail({
        to: ADMIN_EMAIL,
        subject: 'New registration: ' + d.pass + ' — ' + d.first + ' ' + d.last,
        htmlBody: '<p>' + name + ' · ' + esc(d.email) + ' · ' + esc(d.phone) + '<br>' + esc(d.org) + '</p><p>' + ref + '</p>'
      });
    }
  } catch (ex) {
    console.error('Email failed', ex);
  }
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor: creates the sheet with headers and asks for permissions. */
function setup() {
  getSheet();
  setupContent();
  console.log('Ready. Remaining email quota today: ' + MailApp.getRemainingDailyQuota());
}

# Editing passes, speakers and sponsors

Ticket prices, speakers and sponsors are edited in the **same Google Sheet** that collects registrations.
Change a cell and the website shows it **within a few seconds**. You don't need to touch the code,
rebuild the site or redeploy anything.

The sheet has three tabs for this: **Passes**, **Speakers** and **Sponsors**. On every tab:

- **One row = one item.** The order of the rows is the order on the website.
- **Show** column: `Yes` shows the row, `No` hides it (handy for drafts or someone not yet confirmed).
- Don't rename the tabs or the headings in row 1.

## Passes (ticket prices)

| Column | What to put | Example |
| --- | --- | --- |
| Show | Yes / No | Yes |
| Pass name | Name shown on the card and in the registration form | Congress Pass |
| Price | Any text | BDT 8,000 |
| Benefits (one per line) | Press **Alt+Enter** (Windows) or **Cmd+Enter** (Mac) inside the cell for a new line, or separate with `;` | All six plenaries; Lunch both days; Delegate kit |
| Highlight | `Yes` for the dark, featured card (use it on one pass) | Yes |

New passes also appear in the registration form's "Pass type" list automatically.
**Exhibitor** and **Speaker / Sponsor enquiry** are always offered on the form as well.

> Renaming a pass that people have already registered for is fine; old rows in Registrations keep the old name.

## Speakers

| Column | What to put |
| --- | --- |
| Show | Yes / No |
| Name | Full name |
| Role / title | e.g. Keynote Speaker, Panellist, Secretary |
| Organization | e.g. Ministry of Civil Aviation and Tourism |
| Photo link | A photo link (see below). Leave empty to show the person's initials instead. |
| Session or topic | Optional, shown under the name |

While no speaker is set to `Yes`, the website shows "Speakers to be announced".

## Sponsors

| Column | What to put |
| --- | --- |
| Show | Yes / No |
| Name | Company or organisation |
| Category | Groups logos under a heading, e.g. `Title Partner`, `Gold Partner`, `Media Partner`, `Organizer`. Rows with the same category appear together, in the order the categories first appear. |
| Logo link | A logo link (see below). Leave empty to show the name as text. |
| Website | Optional `https://` link; the logo becomes clickable |

## Photo and logo links

Either of these works:

1. **Google Drive (easiest):** upload the image to Drive → right-click → **Share** → *General access*:
   **Anyone with the link** → **Copy link**, and paste that link in the cell.
2. **Any web address** that starts with `https://` and opens the image itself.

Use square photos for speakers if you can (they're shown in a 4:5 frame, cropped from the centre) and
logos on a white or transparent background. Links starting with `http://` (no **s**) are ignored for safety.

## If something doesn't show

- Check the row's **Show** is `Yes` and the **Name** / **Pass name** cell isn't empty.
- Reload the page with **Ctrl+Shift+R**. Visitors may see the previous version for up to 5 minutes.
- A Drive image that doesn't appear is usually not shared as "Anyone with the link".

---

## One-time setup (already-running sheet)

Do this once after this feature is added, in the Google Sheet:

1. **Extensions → Apps Script**, replace all of `Code.gs` with the new
   [`google-apps-script/Code.gs`](google-apps-script/Code.gs), and **Save**.
2. Pick **`setup`** in the function list and press **Run**. It adds the Passes, Speakers and Sponsors tabs
   with starting rows (your current passes and partner logos). Existing tabs and registrations are not touched.
3. **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy.**
   The web-app URL stays the same, so nothing changes on the website side.

Until step 3 is done, the website keeps showing the built-in passes and partners, so nothing breaks in the meantime.

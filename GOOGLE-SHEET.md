# Registrations → Google Sheet

The registration form sends each registration to a small Google Apps Script, which:

- adds a row to the **Registrations** sheet (timestamp, reference, all form fields, and a *Status* column for you),
- emails the delegate a confirmation with their reference (e.g. `BDTS-7K3Q9A`),
- emails **bdtourismsummit@gmail.com** a short note about the new registration.

It's free and needs no server. The script is in [`google-apps-script/Code.gs`](google-apps-script/Code.gs).

## Setup (about 10 minutes)

Do this while signed in to the Google account that should own the data (ideally **bdtourismsummit@gmail.com**,
because confirmation emails are sent from that account).

1. **Create the sheet.** Go to <https://sheets.new> and name it `BDTS 2027 Registrations`.
2. **Add the script.** In the sheet: **Extensions → Apps Script**. Delete everything in `Code.gs`, paste in the whole
   of `google-apps-script/Code.gs` from this project, and press **Save** (💾).
3. **Run setup once.** In the toolbar's function menu pick **`setup`**, then press **Run**.
   Google asks for permission: **Review permissions → choose your account → Advanced → Go to (project name) → Allow**.
   (The "unverified app" warning appears because you wrote the script yourself; that's normal.)
   A **Registrations** tab with coloured headers appears in the sheet.
4. **Publish it.** **Deploy → New deployment →** ⚙️ **Web app**:
   - Description: `BDTS registration`
   - Execute as: **Me**
   - Who has access: **Anyone**

   Press **Deploy** and copy the **Web app URL** (`https://script.google.com/macros/s/…/exec`).
5. **Check it.** Open that URL in your browser. It should say *"BDTS 2027 registration endpoint is running."*
6. **Connect the website.** In this project, put the URL in `.env.production`:

   ```
   VITE_FORM_ENDPOINT=https://script.google.com/macros/s/…/exec
   ```

   (Also in `.env.development` if you want to test with `npm run dev`.) Then `npm run build` and upload `dist/`.

Without `VITE_FORM_ENDPOINT` the form falls back to opening the visitor's email app, as before.

## Editing passes, speakers and sponsors

These are edited in the Passes, Speakers and Sponsors tabs of the same sheet. See **[EDITING-CONTENT.md](EDITING-CONTENT.md)**.

## Changing the script later

After editing the script, publish the change **without changing the URL**:
**Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy.**
(Choosing *New deployment* instead would give a new URL, which you'd then have to put in `.env.production`.)

Things you might want to change at the top of the script:

| Setting | What it does |
| --- | --- |
| `ADMIN_EMAIL` | Who gets notified of each registration. Set to `''` to turn off. |
| `SEND_CONFIRMATION` | `false` stops the confirmation email to delegates. |
| `EXTRA_PASS_OPTIONS`, `ATTENDEE_TYPES`, `INTERESTS` | Form options besides the passes. Must match `src/data.js` if you change the form. |

## Good to know

- **Email limit:** a free Gmail account can send about **100 emails a day**, and each registration uses 2
  (delegate + admin), so roughly 50 registrations a day get emails. If the limit is reached, registrations are
  **still saved**; only the emails are skipped. To save quota, set `ADMIN_EMAIL = ''` and use the sheet's own
  **Tools → Notification settings** instead.
- **Use the Status column** to track people (New → Contacted → Paid → Confirmed). The script never changes it.
- **Don't rename the `Registrations` tab or reorder its columns.** Add your own columns to the right if you need more.
- **Share the sheet carefully.** Anyone with edit access can change or delete registrations. Use *View* access for
  most people, and check **File → Version history** if something goes missing.
- Text that looks like a formula (starting with `=`, `+`, `-`, `@`) is stored as plain text, so a visitor can't put
  a working formula into your sheet.

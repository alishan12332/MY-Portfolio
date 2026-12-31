# Portfolio database setup

The portfolio uses Supabase for project records, admin email/password sign-in, and uploaded project images. The Supabase browser key is a public/anon key; never put a `service_role` key in this site.

## 1. Create the database

1. Create a Supabase project.
2. Open **SQL Editor** and run `supabase/migrations/20261230160000_schema.sql`. This creates the projects table, public read/admin-only write policies, image bucket, and current portfolio projects.
3. Run `supabase/migrations/20261230160100_contact_requests.sql` to create the private contact-request table and its row-level security policies. Re-run it after updating the project to add the contact-email delivery status fields and grant the Edge Function service role access to update delivery state and delete replied requests.
4. Run `supabase/migrations/20261230160200_meeting_bookings.sql` to create the meeting schedule and private client-booking tables.
5. Run `supabase/migrations/20261231120000_project_adsense_category.sql` to enable AdSense readiness as a project category on existing databases.
6. Run `supabase/migrations/20261231121500_adsense_approved_sites.sql` to enable the private AdSense site tracker and its public aggregate count.
7. Run `supabase/migrations/20261231122500_client_testimonials.sql` to enable admin-managed client testimonials.
8. In **Authentication → Settings**, turn off public sign-ups.
9. In **Authentication → Users**, add an admin user with the footer email `haseebahmadkharal7@gmail.com` and set its password directly in Supabase.
10. In SQL Editor, allow that account to manage projects:

   ```sql
   insert into public.portfolio_admins (user_id)
   select id from auth.users where email = 'haseebahmadkharal7@gmail.com'
   on conflict do nothing;
   ```

## 2. Configure the website

In `src/lib/supabase.js`, set the project URL and the public/anon key from **Project Settings → API**:

```js
window.PORTFOLIO_SUPABASE_CONFIG = {
  url: "https://your-project-id.supabase.co",
  anonKey: "your-public-anon-key"
};
```

The anon key is designed to be used by the browser. Row-level security keeps unpublished projects private, limits project and image changes to the admin account, and allows public contact submissions without public access to the requests.

## 3. Sign in and manage projects

- Open `public/admin.html` locally or at your deployed site and sign in.
- Add a project, choose **Personal project** or **Company project**, and mark it published to show it on the portfolio.
- Select an image to upload it to Supabase Storage, or enter an existing image URL.
- Edit or delete projects from the saved-project list. Deleting a project also attempts to remove its uploaded image.
- Contact requests are saved as `pending` and do not send the WhatsApp number on submission. Only an authenticated admin can confirm a request and trigger its email. Delivery state is stored so failed sends can be retried without re-sending requests already marked sent. Ask requesters to check their Spam folder if they cannot find an approved confirmation email.

The portfolio loads published database entries after configuration. If the database is not configured, the current HTML projects remain as a local preview. Database connection errors are shown on the portfolio instead of silently presenting the database as connected.

## 4. Configure automatic meetings

The portfolio has a guided booking chat. When enabled, it proposes the next free 30-minute slot, Monday-Friday, 09:00-17:00 Asia/Karachi, up to 30 days ahead. The request stays pending and holds that time while the admin reviews it. The admin receives an email and can confirm or decline it from the dashboard. On confirmation, the system checks availability again, creates a Google Calendar event with a Google Meet link, sends the calendar invitation with Haseeb's WhatsApp contact for meeting details, and emails the client the confirmed time and link. The dashboard also records delivery status and allows the admin to resend a failed client email. Once a meeting is marked complete, the admin can delete its booking record from the dashboard; the Google Calendar event is retained.

### Google Calendar

1. In Google Cloud Console, enable the Google Calendar API and create a service account.
2. Create a JSON key for the service account. Keep the key private; do not commit it or paste it into the website.
3. Share the calendar you want to use with the service account email and grant permission to make changes to events and create Google Meet links. Copy the calendar ID from Google Calendar settings.

### Gmail SMTP

The Edge Functions send email through Gmail SMTP using Nodemailer over TLS on port 465. Enable 2-Step Verification on the Gmail account, then create a Google App Password. Use the App Password, not the account password. Supabase blocks outbound SMTP ports 25 and 587.

### Deploy Supabase Edge Functions and set secrets

Install/use the Supabase CLI, link this folder to the existing Supabase project, and deploy the Edge Functions:

```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy meeting-book
supabase functions deploy meeting-confirm
supabase functions deploy contact-confirm
```

In **Supabase Dashboard → Edge Functions → Secrets**, add these values. The Supabase URL and service-role key are provided to Edge Functions by Supabase; do not add either to browser code.

| Secret | Value |
| --- | --- |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Service account email from Google Cloud |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | `private_key` from the service account JSON |
| `GOOGLE_CALENDAR_ID` | Calendar ID to check and add events to |
| `GMAIL_USER` | Gmail address used to authenticate and send email, displayed to recipients as HaseebTech |
| `GMAIL_APP_PASSWORD` | Google App Password for that Gmail account |
| `WHATSAPP_NUMBER` | International WhatsApp number using digits only, including country code; keep it in Edge Function secrets |
| `ADMIN_NOTIFICATION_EMAIL` | `haseebahmadkharal7@gmail.com` |
| `ADMIN_SITE_URL` | Exact URL of the separate admin Vercel project |
| `ALLOWED_ORIGINS` | Comma-separated portfolio and admin URLs, for example `https://your-portfolio.vercel.app,https://your-admin.vercel.app`; for local admin testing, also allow `http://127.0.0.1:8765` |

Remove any obsolete email-provider secrets from Supabase Edge Function secrets. Keep the Gmail credentials only in Edge Function secrets, never in browser code.

After the secrets are saved, sign in to the admin panel, open **Clients**, and enable automatic client meeting booking. The feature is off by default. If a time is taken before approval, the request is moved to the next free time and the admin is asked to review it again. If configuration or email delivery fails, the dashboard reports the problem and allows retrying a failed client confirmation email.

## 5. Manage requests and clients

- Open `public/admin.html` locally or at your deployed admin site and sign in.
- Review incoming inquiries and meeting requests in **Clients**. Confirm a pending inquiry to email the requester the WhatsApp number and link; retry requests marked failed. Replied inquiries can be deleted from the admin list. If delivery is uncertain, check Gmail Sent before taking action, because automatic retry is blocked to prevent duplicates.
- Confirm or decline a pending meeting. Confirming creates the calendar event and Meet link, then emails the client; resend failed confirmation emails from the meeting card.
- Manage portfolio entries under **Projects**. Select an image to upload it to Supabase Storage, or enter an existing image URL.
- Manage testimonials under **Projects → Client feedback**. Save feedback as a draft until the client has given permission, then confirm permission and publish it. The public portfolio shows up to the five most recently published testimonials; admins can view and edit all records.
- In **Projects → Site approval tracker**, add each website and select the exact status shown in your AdSense Sites page. Confirm the “Ready” status and record the date you checked it before a site contributes to the public Ready count. Google does not update this tracker automatically; recheck and update statuses in AdSense. Website URLs are visible only to authorized admins; the public page receives only the aggregate count.

## 6. Deploy the portfolio and admin separately on Vercel

Create two Vercel projects from this same GitHub repository. Set the root directory to `.` for both projects.

### Portfolio project

- Build command: `npm run build:portfolio`
- Output directory: `dist/portfolio`
- Environment variable `ADMIN_SITE_URL`: the admin project's production URL

### Admin project

- Build command: `npm run build:admin`
- Output directory: `dist/admin`
- Environment variable `PORTFOLIO_SITE_URL`: the portfolio project's production URL

The build scripts default to `https://haseebtech-portfolio.vercel.app` and `https://haseebtech-admin.vercel.app`. Set the environment variables to the actual Vercel URLs if you choose different project names or custom domains, then redeploy both projects.

Add both production URLs to **Authentication → URL Configuration → Redirect URLs** in Supabase, and set the portfolio URL as the **Site URL**. Set the portfolio URL in `ALLOWED_ORIGINS`. After deployment, verify portfolio projects, admin sign-in, project management, contact request details, meeting availability, client bookings, and admin email notifications.

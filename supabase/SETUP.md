# Portfolio database setup

The portfolio uses Supabase for project records, admin email/password sign-in, and uploaded project images. The Supabase browser key is a public/anon key; never put a `service_role` key in this site.

## 1. Create the database

1. Create a Supabase project.
2. Open **SQL Editor**, paste in `supabase/schema.sql`, and run it. This creates the projects table, public read/admin-only write policies, image bucket, and current portfolio projects.
3. Run `supabase/contact-requests.sql` in the SQL Editor to create the private contact-request table and its row-level security policies. If the main schema is already installed, only this additional migration is needed.
4. In **Authentication → Settings**, turn off public sign-ups.
5. In **Authentication → Users**, add an admin user with the footer email `haseebahmadkharal7@gmail.com` and set its password directly in Supabase.
6. In SQL Editor, allow that account to manage projects:

   ```sql
   insert into public.portfolio_admins (user_id)
   select id from auth.users where email = 'haseebahmadkharal7@gmail.com'
   on conflict do nothing;
   ```

## 2. Configure the website

In `supabase-config.js`, set the project URL and the public/anon key from **Project Settings → API**:

```js
window.PORTFOLIO_SUPABASE_CONFIG = {
  url: "https://your-project-id.supabase.co",
  anonKey: "your-public-anon-key"
};
```

The anon key is designed to be used by the browser. Row-level security keeps unpublished projects private, limits project and image changes to the admin account, and allows public contact submissions without public access to the requests.

## 3. Sign in and manage projects

- Open `admin.html` locally or at your deployed site and sign in.
- Add a project, choose **Personal project** or **Company project**, and mark it published to show it on the portfolio.
- Select an image to upload it to Supabase Storage, or enter an existing image URL.
- Edit or delete projects from the saved-project list. Deleting a project also attempts to remove its uploaded image.
- Review the latest contact requests in the **Contact requests** panel. Only authenticated portfolio admins can read them.

The portfolio loads published database entries after configuration. If the database is not configured, the current HTML projects remain as a local preview. Database connection errors are shown on the portfolio instead of silently presenting the database as connected.

## 4. Deploy on Vercel

Import the portfolio repository in Vercel and deploy it as a static site from the repository root (no build command is needed). After deployment:

1. Add the production URL to **Authentication → URL Configuration → Site URL** and **Redirect URLs** in Supabase.
2. Open `/admin.html` on the deployed site and verify admin sign-in.
3. Open the portfolio and verify published projects and uploaded images.

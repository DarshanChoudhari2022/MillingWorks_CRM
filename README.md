# Milling Works website

This repository contains the responsive Milling Works marketing website. It presents the company, dental laboratory, record-auditing, design-support, and practice-outsourcing services, with guided enquiry handoffs for prospective clients.

## Confirmed contact details

- Contacts: Akash Gaurav and Arjun Rana
- Phone / WhatsApp: +91 83909 98058
- Email: sales@millingworks.com
- Address: Building B, Office 317, Surawalla Mark Plazzo, S. No. 27, Mulshi, Hinjawadi, Pune 411057, India

## Local development

Install dependencies:

```bash
npm install
```

Start the Vite development server:

```bash
npm run dev
```

Run the unit and component tests:

```bash
npm run test:run
```

Install Chromium once, then run the browser tests:

```bash
npx playwright install chromium
npm run test:e2e
```

Create a production build:

```bash
npm run build
```

## Enquiry handling

The contact form and guided assistant prepare reviewable WhatsApp and email links. The visitor chooses an app and sends the enquiry themselves. This project includes no backend, does not store form submissions, and never claims that an enquiry was sent or delivered.
## CRM workspace

Run `npm run dev` and open [the CRM](http://localhost:5173/crm/). The CRM has its own entry point at `/crm/` and uses the public site's logo and brand styling. With both Supabase settings blank, it opens a demo with fictional records stored in the current browser. Open **Your account** to try the different roles.

### Connect Supabase

1. Apply the [CRM schema](supabase/migrations/202612210001_crm.sql), [workspace summaries](supabase/migrations/202612220001_crm_summaries.sql), and [team name permission](supabase/migrations/202612230001_crm_member_name.sql) in order in your Supabase SQL Editor or through your migration workflow.
2. Copy `.env.example` to `.env.local`. Fill in the project URL and **publishable** key. Set the same variables on the deployment host. Choose the workspace currency before issuing documents. GBP is the default.
3. Disable public sign-ups in Supabase Authentication and create each user's email/password account in **Authentication → Users**. Add a matching CRM member from the SQL Editor. For example, replace the sample email and display name below with the first user's details.

   ```sql
   insert into public.crm_members (id, name, email, role)
   select id, 'Workspace Owner', email, 'super_admin'
   from auth.users
   where email = 'owner@example.com';
   ```

4. Repeat for each team member using `admin`, `employee`, or `agent`. Multiple users can have the same role. Restart the dev server or rebuild and deploy, then sign in at `/crm/`. Demo records stay in the local demo store.

| Role | Access |
| --- | --- |
| Super Admin | Organization-wide CRM and billing, team directory, and Admin/Employee role changes |
| Admin | Organization-wide CRM and billing, plus the team directory |
| Employee | Organization-wide lead, customer, billing, and reporting work |
| Agent | Assigned leads and customers, lead conversion, and reports for their own activity |

Assign at least one agent before creating a lead or entering a customer directly. The assigned agent is copied to the customer as the closing agent when a lead is converted. Use the invoice's **Record payment** action for partial or full payments, and **Print / PDF** for a shareable document. Direct call, email, and WhatsApp actions open the device's corresponding app. Lead forms, messaging automation, and notification delivery can be connected separately.

### Deploy the CRM to Vercel

For Android builds and iPhone installation, see [the mobile guide](MOBILE.md).

1. Import `DarshanChoudhari2022/MillingWorks_CRM` from GitHub. Use `main` as the Production Branch and the repository root as the Root Directory.
2. Keep the Vite preset. The repository's `vercel.json` runs `npm run build:crm` and publishes `dist`.
3. Under Settings → Environment Variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from your Supabase project. Set `VITE_CRM_CURRENCY` to `GBP` or the currency chosen before issuing documents. Apply these settings to Production.
4. Deploy or redeploy after saving the variables, then open `/crm` on the deployment URL.
5. The password reset action uses the `crm-reset-password` Edge Function in Supabase. Deploy it to the Supabase project if setting up a new backend. The browser build uses only the publishable key.

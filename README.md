# FF SHOP BD (Consolidated GitHub + Vercel + Supabase)

Consolidated from the original 40 HTML pages into a clean, fast project structure while keeping the homepage layout intact and adding a full **Admin Panel**, **Supabase database integration**, and **Vercel Serverless APIs**.

## Links
- **Telegram Channel:** [@asmods_official](https://t.me/asmods_official)
- **Owner Username:** [@as_owner99](https://t.me/as_owner99)

## Project Structure
- `index.html` — Homepage (same layout, rebranded to **FF SHOP BD**) + SPA modals (Login/Sign Up, Order, My Orders, Contact) + Live Supabase Packages grid
- `admin.html` — Full Admin Panel (Site Name, Logo, Banner, Notice, Telegram links, Packages for Like / Diamond Topup / Guild Glory, API Config, Orders)
- `app.js` — Unified frontend JS connecting `index.html` with Supabase & `/api/*`
- `api/config.js` — Returns public `SUPABASE_URL` & `SUPABASE_ANON_KEY`
- `api/namecheck.js` — Free Fire UID Namecheck API proxy
- `api/like-api.js` — Free Fire Like API trigger endpoint
- `api/order-create.js` — Order creation endpoint for Like, Diamond Topup & Guild Glory (NagorikPay hook ready)
- `supabase_schema.sql` — Run once in Supabase SQL Editor
- `vercel.json` — Vercel routing config

## Setup Guide
1. **Supabase**
   - Create a new project at [supabase.com](https://supabase.com).
   - Open **SQL Editor**, paste and run `supabase_schema.sql`.
   - Go to **Authentication → Users** and add your Admin Email & Password.
   - Copy **Project URL** and **Anon Key** from **Project Settings → API**.

2. **GitHub & Vercel**
   - Push this folder to a GitHub repository.
   - Import the repo into [vercel.com](https://vercel.com).
   - Add **Environment Variables** in Vercel:
     - `SUPABASE_URL`
     - `SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY` (optional, recommended for `api/order-create.js`)
     - `LIKE_API_URL` (your Free Fire Like API endpoint)
     - `LIKE_API_KEY` (optional)
     - `NAMECHECK_API_URL` (your Free Fire Namecheck API endpoint)
   - Deploy!

3. **NagorikPay (Future)**
   - Add your NagorikPay API key in `admin.html` → **API Config** when ready, and connect the webhook inside `api/order-create.js`.

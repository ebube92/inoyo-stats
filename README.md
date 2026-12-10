# Inoyo Stats

A lightweight football goals & assists tracker built with **Vite + React + TypeScript + Tailwind CSS** and **Supabase** (no custom backend required).

## Features

- **Goals & Assists tabs** with ranked leaderboards per time period/season
- **PIN-protected edit mode** — everyone can view stats & history; only trusted stat-keepers with the PIN can add/remove goals, assists, players, or periods
- **Append-only Activity Log** — every `+1` and `-1` change is permanently logged with the stat-keeper's name and exact timestamp

## Local Development

```bash
npm install
npm run dev
```

Without a `.env` file, the app runs in **Local Mode** (`localStorage`) with default PIN `1234`.

## 1. Connect Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → **New query**, paste the contents of `supabase/schema.sql`, and click **Run**.
3. Copy `.env.example` to `.env` and fill in your values (from **Project Settings → API**):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
VITE_ADMIN_PIN=your-secret-pin
```

4. Restart `npm run dev`.

## 2. Push to GitHub

```bash
git init
git add .
git commit -m "Initial Inoyo Stats tracker"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

*(`.env` is already in `.gitignore`, so your secrets will not be committed.)*

## 3. Deploy for Free on Vercel

1. Import your GitHub repo at [vercel.com](https://vercel.com).
2. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_ADMIN_PIN`
3. Click **Deploy** and share the live link with your friends.

# Deploy My Cricket Manager 24/7 (Free Tier Guide)

This guide gives you a **permanent `https://my-cricket-manager.onrender.com` URL** that works on any mobile phone, tablet, or laptop from any network—even when your PC is turned off.

---

## Step 1: Create a Free Cloud Database (MongoDB Atlas)

1. Sign up free at **https://www.mongodb.com/cloud/atlas/register** and create an **M0 Free** cluster.
2. Under **Database Access**, create a database user (username + password — save these).
3. Under **Network Access**, click **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`) so Render's servers can connect.
4. Click **Connect → Drivers** and copy your connection string, replacing `<password>` and adding `/my-cricket-manager` before `?`:
   ```text
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/my-cricket-manager?retryWrites=true&w=majority
   ```

---

## Step 2: Upload Project to GitHub

*(Never upload `node_modules/` or `backend/.env` — the included `.gitignore` excludes them automatically.)*

1. Create a new repository on **https://github.com/new** (e.g. `my-cricket-manager`).
2. Either install **GitHub Desktop** / **Git for Windows** and push `D:\cricket\my-cricket-manager`, or upload the `my-cricket-manager` folder (excluding `node_modules` and `backend/.env`).

---

## Step 3: Deploy on Render (2 Clicks via `render.yaml`)

1. Sign up free at **https://render.com** using your GitHub account.
2. Click **New + → Blueprint** and select your `my-cricket-manager` repository.
3. Render automatically reads `render.yaml` (which builds the React PWA frontend and starts the Node/Express server).
4. When prompted for **`MONGODB_URI`**, paste your MongoDB Atlas connection string from Step 1 and click **Apply**.
5. Once live, Render gives you a permanent HTTPS URL like:
   ```text
   https://my-cricket-manager.onrender.com
   ```

*(Optional: If you also want `CORS_ORIGIN` locked to your exact Render URL, update `CORS_ORIGIN` in Render → Environment to `https://my-cricket-manager.onrender.com`.)*

---

## Step 4: Install on Mobile & Desktop

1. Open your permanent `https://...onrender.com` URL on your phone or your friends' phones.
2. **Android (Chrome):** Tap **Install App** (or Chrome `⋮` → **Install app**).
3. **iPhone/iPad (Safari):** Tap **Share** → **Add to Home Screen**.
4. Register an account or create a Super Admin in Render Shell (`npm run bootstrap-admin`). Every player, team, match, and live score now saves to your shared MongoDB Atlas cloud database 24/7!

> **Note on Render Free Tier:** Free Render web services sleep after 15 minutes of inactivity and take ~30–50 seconds to wake up on the first visit; after waking up, scoring and navigation run smoothly.

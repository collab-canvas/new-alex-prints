# AlexPrints 3D

## Put it on Render
1. Upload all these files to the root of a GitHub repo.
2. In Render: New > Web Service > pick the repo. Build `npm install`, start `npm start`, Free plan.
3. Add environment variable `ADMIN_PASSWORD` (long and unique).

## Keep your uploads (important)
Render's free plan wipes uploaded files on every restart, redeploy or sleep.
To keep them:
1. Create a fine-grained GitHub token for that repo only, with Contents: Read and write.
2. In Render add `GITHUB_TOKEN` and `GITHUB_REPO` (for example `yourname/alexprints`). The `data` branch is created for you.

If the repo is public, so is everything in the `data` branch.

## Using it
- Admin: yoursite.onrender.com/admin, or type `admin` on the home page (keyboard).
- Downloads: /projects, and each file at /project/its-title. OBJ copies are made from your STL automatically.
- Once you have saved anything in admin, edit products there, not in products.json.

## Social logos
Add the official logo files as `gmail.png` and `tiktok.png` next to the other files. They replace the simple icons automatically.

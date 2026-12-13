# APS Builders & Developers (Alappuzha)

Static architectural portfolio, interactive floor-plan and 3D courtyard house study, project archive, Alappuzha site-visit booking desk, careers desk, and automatic Web3Forms email notifications — ready to host for free on GitHub Pages with no backend server.

## Deploy on GitHub Pages

1. Push this repository to GitHub (default branch `main`).
2. In your GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) builds `dist/` and publishes your site automatically on every push.

## Automatic Email Notifications (Web3Forms)

Website visits (once per browser session via `sessionStorage`), Appointment Desk bookings, career applications, and footer newsletter subscriptions automatically send JSON POST notifications to `https://api.web3forms.com/submit` via `auto-email.js`.

## Run Locally

```sh
npm install
npm run dev
```

Open **http://localhost:3000/**.

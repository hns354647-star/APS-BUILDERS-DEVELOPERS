# APS Builders & Developers (Alappuzha)

Static architectural portfolio, interactive floor-plan and 3D courtyard house study, project archive, Alappuzha site-visit booking desk, careers desk, and automatic email notifications — ready to host for free on GitHub Pages with no API keys or backend server.

## Deploy on GitHub Pages

1. Push this repository to GitHub (default branch `main`).
2. In your GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) builds `dist/` and publishes your site automatically on every push.

## Automatic Email Notifications (`hns354647@gmail.com`)

Website visits, bookings, career applications, and newsletter sign-ups are automatically emailed to `hns354647@gmail.com` via FormSubmit (`auto-email.js`) directly from the browser — no API keys or server required.

**One-time activation:** The very first time someone opens the live GitHub Pages URL or submits a booking, FormSubmit sends a one-click confirmation email to `hns354647@gmail.com`. Click **Activate Form** once in that email, and all future visit and booking alerts will arrive automatically.

## Run Locally

```sh
npm install
npm run dev
```

Open **http://localhost:3000/**.

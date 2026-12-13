import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import nodemailer from 'nodemailer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  validateBookingInput,
  validateCareerInput,
  createBookingRecord,
  createCareerRecord,
} from './studio-desk-logic.js';
import {
  parseSmtpConfig,
  sanitizeVisitPayload,
  buildVisitEmail,
  buildBookingEmail,
  buildCareerEmail,
  isValidEmail,
  buildSubscribeEmail,
  createRateLimiter,
} from './email-notifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const visitLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 1,
});

const submissionLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 6,
});

let cachedTransporterKey = '';
let cachedTransporter: nodemailer.Transporter | null = null;
let warnedMissingSmtp = false;

function getTransporter() {
  const config = parseSmtpConfig(process.env);
  if (!config.configured) {
    if (!warnedMissingSmtp) {
      warnedMissingSmtp = true;
      console.warn(
        '[email] SMTP_USER and SMTP_PASS are not configured yet; email notifications will be skipped until credentials are added.',
      );
    }
    return { config, transporter: null };
  }

  const key = `${config.host}:${config.port}:${config.secure}:${config.user}`;
  if (!cachedTransporter || cachedTransporterKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    });
    cachedTransporterKey = key;
  }

  return { config, transporter: cachedTransporter };
}

async function sendNotification(
  buildMail: (opts: { notifyEmail: string; from: string }) => nodemailer.SendMailOptions,
): Promise<{ delivered: boolean; reason?: string }> {
  const { config, transporter } = getTransporter();
  if (!transporter) {
    return { delivered: false, reason: 'smtp_not_configured' };
  }

  try {
    const mailOptions = buildMail({
      notifyEmail: config.notifyEmail,
      from: config.from,
    });
    await transporter.sendMail(mailOptions);
    return { delivered: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown SMTP error';
    console.error('[email] Failed to send notification:', message);
    return { delivered: false, reason: 'smtp_delivery_failed' };
  }
}

function getClientIp(req: Request): string {
  const rawIp = req.ip || req.socket.remoteAddress || 'unknown';
  return String(rawIp).replace(/^::ffff:/, '').slice(0, 64);
}

function todayIsoUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const config = parseSmtpConfig(process.env);
    res.json({
      ok: true,
      emailConfigured: config.configured,
    });
  });

  app.post('/api/notify/visit', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = visitLimiter.check(ip);
    if (!rate.allowed) {
      res.status(200).json({ ok: true, notified: false, deduplicated: true });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const visit = sanitizeVisitPayload(body, {
      ip,
      userAgent: req.get('user-agent') || '',
      timestamp: new Date().toISOString(),
    });

    const result = await sendNotification(({ notifyEmail, from }) =>
      buildVisitEmail({ visit, notifyEmail, from }),
    );

    res.status(200).json({
      ok: true,
      notified: result.delivered,
    });
  });

  app.post('/api/bookings', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = submissionLimiter.check(`booking:${ip}`);
    if (!rate.allowed) {
      res.status(429).json({
        ok: false,
        error: 'Too many booking requests. Please wait a few minutes before trying again.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const validation = validateBookingInput(body, todayIsoUtc());
    if (!validation.isValid) {
      res.status(400).json({
        ok: false,
        errors: validation.errors,
      });
      return;
    }

    const record = createBookingRecord(body);
    const result = await sendNotification(({ notifyEmail, from }) =>
      buildBookingEmail({ record, notifyEmail, from }),
    );

    res.status(200).json({
      ok: true,
      record,
      emailDelivered: result.delivered,
    });
  });

  app.post('/api/careers', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = submissionLimiter.check(`career:${ip}`);
    if (!rate.allowed) {
      res.status(429).json({
        ok: false,
        error: 'Too many applications submitted. Please wait a few minutes before trying again.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const validation = validateCareerInput(body);
    if (!validation.isValid) {
      res.status(400).json({
        ok: false,
        errors: validation.errors,
      });
      return;
    }

    const record = createCareerRecord(body);
    const result = await sendNotification(({ notifyEmail, from }) =>
      buildCareerEmail({ record, notifyEmail, from }),
    );

    res.status(200).json({
      ok: true,
      record,
      emailDelivered: result.delivered,
    });
  });

  app.post('/api/subscribe', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = submissionLimiter.check(`subscribe:${ip}`);
    if (!rate.allowed) {
      res.status(429).json({
        ok: false,
        error: 'Too many requests. Please wait a few minutes before trying again.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const email = String(body.email || '').trim();
    if (!isValidEmail(email)) {
      res.status(400).json({
        ok: false,
        error: 'Enter a valid email address.',
      });
      return;
    }

    const result = await sendNotification(({ notifyEmail, from }) =>
      buildSubscribeEmail({ email, notifyEmail, from }),
    );

    res.status(200).json({
      ok: true,
      emailDelivered: result.delivered,
    });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'Not found' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`APS Builders server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

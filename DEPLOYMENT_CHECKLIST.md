# Deployment Checklist

Run these checks before using the deployed billing app.

1. Run `backend/supabase-schema.sql` in Supabase SQL Editor.
2. Set backend environment variables on Render:
   - `SUPABASE_URL`
   - `SUPABASE_KEY`
   - `SMTP_HOST`
   - `SMTP_PORT`
   - `SMTP_SECURE`
   - `SMTP_EMAIL`
   - `SMTP_PASSWORD`
   - `SMTP_FROM`
   - `PUPPETEER_CACHE_DIR=/opt/render/project/.cache/puppeteer`
3. Deploy backend and frontend.
4. Open `/api/health/checklist` on the backend service.
5. Confirm every checklist item reports `ok: true`.
6. Generate a test invoice.
7. Open Print/PDF and send email PDF, then confirm both PDFs match.

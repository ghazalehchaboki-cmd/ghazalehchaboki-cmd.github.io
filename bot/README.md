# Ghazaleh Motor Shop Telegram Bot

Telegram request intake bot that stores customer requests in the existing Airtable base. It uses long polling, so no public webhook URL is required.

## Runtime
- Node.js 20+
- grammY
- Railway deployment via Nixpacks

## Required environment variables
- `TELEGRAM_BOT_TOKEN`: Telegram bot token (set as a Railway secret; never commit it)
- `AIRTABLE_TOKEN`: Airtable Personal Access Token with record create permission for the existing base

## Optional environment variables
- `AIRTABLE_BASE_ID`: defaults to the existing base `app478Z0u5zfixYHh`
- `AIRTABLE_REQUESTS_TABLE_ID`: defaults to `tblea5y61sGJknEmz`
- `ADMIN_TELEGRAM_ID`: Telegram numeric user ID for new-request alerts
- `CHANNEL_URL`: defaults to `https://t.me/GhazalehMotorStore`

## Deploy
1. Create a Railway project from this repository and set the service root directory to `/bot`.
2. Add the required environment variables in Railway Variables.
3. Deploy. The process starts with Telegram long polling and restarts on failure.

## Safety and data handling
- Secrets are environment variables only; do not put tokens in source files.
- Existing Airtable records are not modified or deleted.
- New requests are created in the existing customer requests table.
- Each request is marked `جدید` and `در صف بررسی انسانی`.
- OpenAI is intentionally not required for the initial launch. Add it later only if AI-based classification or product matching is needed.

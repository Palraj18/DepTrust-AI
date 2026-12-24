# DepTrust AI — Troubleshooting Guide

This guide covers common installation, configuration and runtime issues encountered during local development.

## Table of Contents

- [Backend Startup Issues](#backend-startup-issues)
- [Frontend Startup Issues](#frontend-startup-issues)
- [API Connectivity](#api-connectivity)
- [Supabase Authentication](#supabase-authentication)
- [Dependency Scanning](#dependency-scanning)
- [Environment Variables](#environment-variables)
- [Reporting Issues](#reporting-issues)

## Backend Startup Issues

### Python dependencies are missing

Verify that Python 3.11 is available.

```bash
python --version
```

Activate your virtual environment and run:

```bash
python -m pip install --only-binary=:all: -r backend/requirements.lock.txt
python -m pip check
```

### Backend fails to start

- Verify the environment configuration.
- Ensure port 8000 is available.
- Start the server from the repository root.
- Review terminal error messages.

```bash
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

## Frontend Startup Issues

### Missing Node.js dependencies

Verify the installed versions.

```bash
node --version
npm --version
```

Install the frontend dependencies.

```bash
cd frontend
npm ci
npm run dev
```

Open the local URL displayed by Vite.

## API Connectivity

If the frontend cannot communicate with the backend:

1. Confirm that the backend server is running.
2. Verify the configured API endpoint.
3. Inspect the browser's Network tab.
4. Check the backend health endpoint.

[Backend Health Check](http://127.0.0.1:8000/api/v1/health)

A successful health response does not establish that all external services are available.

## Supabase Authentication

If authentication fails:

- Verify the authorized Supabase configuration.
- Check the configured OAuth redirect URLs.
- Confirm that the required environment variables are available.
- Check whether the Supabase project is active.
- Restart development servers after configuration changes.

Independent Supabase provisioning is currently restricted.

Refer to the [Supabase Setup Guide](docs/SUPABASE_SETUP.md).

## Dependency Scanning

### Incomplete or unavailable scan results

- Check internet connectivity.
- Verify package names and versions.
- Confirm that the uploaded file format is supported.
- Check external registry and OSV availability.
- Review any incomplete verification messages.

An incomplete scan should not be interpreted as confirmation that a dependency is safe.

## Environment Variables

Verify that the following local configuration files exist:

| File | Purpose |
|------|---------|
| `.env` | Backend configuration |
| `frontend/.env.local` | Frontend configuration |

Never commit environment files, authentication tokens,
database credentials or backend-only secret keys.

## Reporting Issues

When submitting a bug report, include:

- Operating system
- Python and Node.js versions
- Steps to reproduce
- Expected and actual behaviour
- Sanitized error messages

Remove all sensitive information before sharing logs.

## Additional Resources

- [Project README](README.md)
- [Supabase Setup](docs/SUPABASE_SETUP.md)
- [Report an Issue](https://github.com/Palraj18/DepTrust-AI/issues)

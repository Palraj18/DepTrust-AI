# DepTrust AI — Developer Setup Guide

This guide helps contributors prepare their development environment,
understand the project structure and validate changes before submission.

## 1. Development Requirements

| Technology | Recommended Version |
|------------|---------------------|
| Python | 3.11 |
| Node.js | 22.13.0 |
| npm | Compatible with Node.js |
| Git | Recent stable version |
| Editor | VS Code or equivalent |

## 2. Initial Setup

Clone the repository.

```bash
git clone https://github.com/Palraj18/DepTrust-AI.git
cd DepTrust-AI
```

Follow the [local installation instructions](../README.md#run-locally)
to install dependencies and configure the environment.

## 3. Project Structure

| Directory | Purpose |
|-----------|---------|
| `backend/` | Backend application and dependencies |
| `backend/app/` | FastAPI application |
| `frontend/` | React and Vite application |
| `frontend/src/` | Frontend source code |
| `docs/` | Technical and research documentation |

## 4. Development Workflow

Start with an updated main branch.

```bash
git switch main
git pull --ff-only origin main
```

Create a dedicated development branch.

```bash
git switch -c feature/your-feature-name
```

Keep changes focused and follow the existing coding conventions.

## 5. Backend Validation

Activate your Python virtual environment and run the following
commands from the repository root.

```bash
python -m pip check
python -m pytest -q
```

For early failure detection during development:

```bash
python -m pytest -x
```

## 6. Frontend Validation

Navigate to the frontend directory.

```bash
cd frontend
```

Run the available validation commands.

```bash
npm run lint
npm test
npm run build
```

Preview the production build locally.

```bash
npm run preview
```

## 7. Configuration and Security

- Use local environment files for configuration.
- Never commit API secrets or authentication tokens.
- Keep backend-only credentials out of frontend variables.
- Use synthetic data for development and testing.
- Avoid committing generated models or private datasets.
- Run live integration tests only with authorized resources.

## 8. Reviewing Changes

Before committing, inspect your modifications.

```bash
git status
git diff
git diff --check
```

Stage only the intended files and review them.

```bash
git diff --cached
```

## 9. Pull Request Checklist

- [ ] Changes have a clearly defined purpose.
- [ ] Relevant tests have been executed.
- [ ] Documentation reflects the changes.
- [ ] Sensitive information has been excluded.
- [ ] Research limitations remain accurately documented.
- [ ] Experimental predictions remain distinguishable from confirmed findings.

## 10. Useful Resources

- [Project Overview](../README.md)
- [Contributing Guidelines](../CONTRIBUTING.md)
- [API Contract](API_CONTRACT.md)
- [Supabase Setup](SUPABASE_SETUP.md)
- [Research Reproducibility](RESEARCH_REPRODUCIBILITY.md)
- [Project History](PROJECT_HISTORY.md)

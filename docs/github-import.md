# GitHub import and verification

Target: `neeraj009mca/edusphere` (private). The connected account was verified, but the repository API returned 404 and no installations or repositories were visible. No remote changes have been made. This package contains an engineering baseline, not a production release.

## Import the prepared Git bundle into an existing empty repository

Install Git and GitHub CLI on your developer machine and place `EduSphere-GitHub-Ready.bundle` in the working directory. Authenticate in your browser. If the repository contains any history, STOP and inspect/merge it; never force push.

```sh
gh auth login --hostname github.com --web
gh auth status
gh auth setup-git
gh repo view neeraj009mca/edusphere --json nameWithOwner,visibility
# Confirm the target is private and has no branches/history first.
git ls-remote https://github.com/neeraj009mca/edusphere.git
git clone -b main EduSphere-GitHub-Ready.bundle edusphere
cd edusphere
git switch main
git branch develop origin/develop
git remote set-url origin https://github.com/neeraj009mca/edusphere.git
git push -u origin main develop
```

If the repository is not empty, do not follow the push step blindly. Use an import branch and review the history first. The bundle includes both main and develop at the same baseline commit. The source ZIP is an alternative if you prefer to initialize Git yourself. The archive contains intentionally disposable local demo credentials in Compose, Keycloak and SQL: do not use them in any shared deployment. Never commit actual school records, keys, tokens, .env files or Terraform state.

## Verify CI

The `EduSphere verification` workflow is triggered by a push, pull request or manual dispatch. It configures Java 25, runs Maven verification, Docker/PostgreSQL smoke checks, React/Playwright browser checks, Expo type checking, offline checks, and Terraform provider validation. It has bounded job execution and a readiness assertion for Vite. It does not deploy production or produce signed native releases. Do not add live credentials for the initial CI run.

```sh
gh run list --workflow ci.yml --branch main --limit 5
# Select the actual run ID from the list.
gh run view RUN_ID --log-failed
```

Set up protection on main with passing CI and review, if supported by your GitHub plan. See `release-backlog.md` and the requirements matrix. Every acceptance gate remains open until there is actual evidence. The offline report in this package is not a full build or security audit.

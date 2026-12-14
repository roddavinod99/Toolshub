# GitHub-to-Oracle deployment design

## Intent

Pushes to `main` should run the project's checks and prepare a deployable release. After the owner approves the `production` GitHub environment, the release should reach the Oracle VM without copying source or credentials into the public website. No production deployment is authorized by this design.

## Goals and constraints

- Use the existing GitHub Actions CI, `npm run package`, Caddy, and systemd setup.
- Use Node 26 for CI and the VM; `package.json` requires Node >=24.
- Build and check the public `dist/` package once per commit; build production dependencies from the lockfile for that same commit.
- Keep production dependencies, the API entrypoint and the lockfile outside Caddy's document root. A release is `/srv/devstackio/releases/<sha>/public` (browser-facing contents of `dist/`) plus private sibling `server.js`, `package.json`, and `node_modules`; `current` points at that release.
- Make the private `node_modules/` unreadable by Caddy even if an older Caddyfile still points at `current`, and install/validate the updated Caddyfile before activating the first release.
- Permit only approved pushes to `main` to reach production, and skip an approved run if its SHA is no longer the tip of `main`. Restrict deployment SSH credentials to the `production` environment, pin the SSH host key, and avoid root SSH. Serialize deployments.
- Make releases immutable, switch the `current` symlink atomically, restart the API, verify health and public responses, and preserve the previous target for rollback.
- Do not expose port 9876. Do not automatically apply DNS, firewall, or Caddy changes from GitHub Actions.

## Approaches

- **VM pulls the repository on every push:** fewer CI transfer steps, but requires repository access on the VM and risks serving source/configuration files. Rejected.
- **CI uploads `dist/` into the current public root:** simple for static pages, but Node dependencies are missing, new JS is not loaded until the service restarts, and in-place updates cannot roll back safely. Rejected.
- **CI uploads a versioned release with a public subdirectory and private API entrypoint and dependencies:** uses the existing packaging and symlink model while keeping server code and dependencies out of Caddy's root. Chosen.

## Rollout

First update and test CI and the deployment procedure in the repository. The owner then prepares the VM and GitHub environment/secrets using the runbook, checks an initial release, and approves a production deployment. A failed deploy must leave the previous release available; production changes require explicit owner approval.

## Non-goals

No self-hosted runner, container registry, automatic DNS changes, autonomous production deployment, or new application features.

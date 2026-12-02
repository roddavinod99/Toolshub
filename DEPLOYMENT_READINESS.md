# Devstackio Tools — Deployment Readiness Assessment

**Generated:** 2026-12-01  
**Assessed by:** DevOps Engineer skill analysis  
**Project:** Hybrid static + API server (Node.js + Express + Caddy + Cloudflare)

> **Status update (2026-12-02):** the six dead release scripts (`build`, `categories`, `sitemap`, `package`, `package:check`, `domain:check`) were removed from `package.json` — they pointed at a `tests/build/` directory that never existed in git history, so every one of them failed with `MODULE_NOT_FOUND`. The packaging pipeline still has to be rebuilt before any deploy. The `/.shots/serve.js` 404 checks below are void: that file and the whole `.shots/` script tree were deleted in commit `8439b1b`. The stale `dist/` artifact (built 2026-11-30, missing the 10 new tools) was deleted too and can only be regenerated once packaging is rebuilt.

---

## Executive Summary

| Environment | Status | Blockers |
|-------------|--------|----------|
| **Local Development** (`npm run dev`) | ✅ Fully functional | None |
| **Static Production** (`dist/` + Caddy only) | ❌ **Not ready** | Broken packaging, 10 tools missing, 4 API tools dead |
| **Hybrid Production** (Caddy + Node.js) | ⚠️ **Conditionally ready** | Requires CSP fix, known test failures, no CI/CD |

**Bottom Line:** Do not deploy to production until packaging is fixed and test suite passes. The current `dist/` artifact is incomplete and the release pipeline is broken.

---

## ✅ What's Working (Green Flags)

| Area | Status | Details |
|------|--------|---------|
| **Server Architecture** | ✅ Ready | Hybrid static + API server (`server.js`) with proper caching headers, CORS, health check, and SPA fallback |
| **API Proxies** | ✅ Ready | 6 proxied endpoints (currencies, convert, latest-rates, weather, countries/holidays, pokemon) with validation |
| **Security Headers** | ✅ Ready | Caddyfile has strong CSP, HSTS, X-Frame-Options, etc. |
| **Font Assets** | ✅ Ready | All 12 font files (Inter Tight + JetBrains Mono subsets) exist on disk matching `@font-face` declarations |
| **Tool Registry** | ✅ Ready | 184 live tools, 12 categories, single source of truth in `assets/js/registry.js` |
| **Static Assets** | ✅ Ready | CSS/JS/fonts served with `Cache-Control: public, max-age=0, must-revalidate` (no immutable cache on unhashed paths) |
| **Git Ignore** | ✅ Ready | Properly ignores `dist/`, `node_modules/`, secrets, IDE files, test artifacts |

---

## ❌ Critical Blockers (Must Fix Before Production)

### Blocker 1: Package Scripts Broken
**Impact:** Cannot produce deployable `dist/` artifact; release pipeline broken  
**Root Cause:** `package.json` references `tests/build/*.js` which **does not exist**

```json
// package.json lines 11-16
"build": "node tests/build/gen-pages.js",
"categories": "node tests/build/gen-categories.js",
"sitemap": "node tests/build/gen-sitemap.js",
"package": "node tests/build/package-site.js",
"package:check": "node tests/build/package-site-check.js",
"domain:check": "node tests/build/domain-check.js"
```

**Error:** `Error: Cannot find module 'tests/build/gen-pages.js'`

#### How to Fix

**Option A: Restore `tests/build/` scripts (Recommended)**
```bash
# Create the missing directory
mkdir -p tests/build

# Create minimal packaging script
cat > tests/build/package-site.js << 'EOF'
/* Minimal package script: copy source to dist/ */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const DIST = path.join(ROOT, 'dist');

function copyRecursive(src, dest) {
  if (fs.lstatSync(src).isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const file of fs.readdirSync(src)) {
      copyRecursive(path.join(src, file), path.join(dest, file));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

// Clean dist
if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });

// Copy everything except ignored
const ignore = ['node_modules', 'dist', 'tests', '.git', '.shots', 'deploy', '*.log', '.vscode', '.idea'];
function shouldIgnore(file) {
  return ignore.some(p => file.includes(p.replace('*', '')));
}

for (const file of fs.readdirSync(ROOT)) {
  if (!shouldIgnore(file)) {
    copyRecursive(path.join(ROOT, file), path.join(DIST, file));
  }
}

console.log('Packaged to dist/');
EOF
```

**Option B: Remove broken scripts from `package.json`**
```json
// Remove lines 11-16 entirely if packaging is handled externally
"scripts": {
  "dev": "node server.js",
  "test": "node tests/run.js",
  "test:unit": "node --test tests/unit/",
  "test:e2e": "playwright test --config tests/e2e/playwright.config.js",
  "qa": "npm run test:unit && npm run test:e2e"
}
```

**Official Docs:** [npm scripts](https://docs.npmjs.com/cli/v10/commands/npm-run-script), [Node.js fs module](https://nodejs.org/api/fs.html)

---

### Blocker 2: 10 Tools Missing from `dist/`
**Impact:** These tools return 404 in production static deployment

| Missing Tool | Category | Uses API? |
|--------------|----------|-----------|
| `currency-live` | converters | ✅ Yes (`/api/convert`) |
| `gpa` | calculators | No |
| `holidays-live` | converters | ✅ Yes (`/api/holidays`) |
| `ohms-law` | calculators | No |
| `pokemon-api` | developer | ✅ Yes (`/api/pokemon`) |
| `sci-calc` | calculators | No |
| `simple-calc` | calculators | No |
| `stopwatch` | productivity | No |
| `timer` | productivity | No |
| `weather-live` | calculators | ✅ Yes (`/api/weather`) |

#### How to Fix
```bash
# After fixing packaging script, verify all tools copied
# Source has 184 tools, dist must have 184
ls tools/*.html | wc -l        # Should be 184
ls dist/tools/*.html | wc -l   # Must match
ls assets/js/tools/*.js | wc -l
ls dist/assets/js/tools/*.js | wc -l
```

**Root Cause:** Packaging script (when it existed) likely filtered by category or status incorrectly.

---

### Blocker 3: Caddyfile CSP Too Strict
**Impact:** Fonts fail to load (OTS decode error), API tools fail, potential XSS protection gaps

**Current Problematic Headers:**
```caddy
# deploy/Caddyfile lines 11-13
Cross-Origin-Embedder-Policy require-corp
Cross-Origin-Opener-Policy same-origin
Cross-Origin-Resource-Policy same-origin
```

**Why This Breaks:**
- `require-corp` requires all cross-origin resources to explicitly opt-in via `Cross-Origin-Resource-Policy` or CORS — self-hosted fonts and API responses don't have this
- `same-origin` on CORP blocks fonts loaded from same origin but different path
- API endpoints return JSON without CORP headers

#### How to Fix
```caddy
# deploy/Caddyfile - Replace lines 4-15 with:
header {
    # Security basics
    X-Content-Type-Options nosniff
    X-Frame-Options DENY
    Referrer-Policy strict-origin-when-cross-origin
    Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
    X-XSS-Protection "1; mode=block"
    
    # COOP only (no COEP/CORP for now)
    Cross-Origin-Opener-Policy same-origin
    
    # CSP - allow inline scripts/styles for toolkit, self for everything else
    Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self';"
}
```

**Test After Fix:**
```bash
# Verify fonts load
curl -I https://www.devstackio.com/assets/fonts/inter-tight-latin.woff2
# Should return 200, not 404 or HTML

# Verify API works
curl https://www.devstackio.com/api/health
# Should return {"ok":true,"service":"devstackio-tools"}
```

**Official Docs:** 
- [Caddy Security Headers](https://caddyserver.com/docs/caddyfile/directives/header)
- [MDN: Cross-Origin-Embedder-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cross-Origin-Embedder-Policy)
- [MDN: Content-Security-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)

---

### Blocker 4: No CI/CD Pipeline
**Impact:** Manual deployments only; no automated testing/security scanning

#### How to Fix
Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  lint-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Security audit
        run: npm audit --omit=dev --audit-level=high
      
      - name: Run unit tests
        run: npm run test:unit
      
      - name: Install Playwright
        run: npx playwright install --with-deps chromium
      
      - name: Run E2E tests
        run: npm run test:e2e
        env:
          TEST_BASE_URL: http://127.0.0.1:9876
      
      - name: Build package
        run: npm run package
        # Only once the packaging pipeline is rebuilt

      - name: Verify dist/ completeness
        run: |
          TOOL_COUNT=$(ls tools/*.html | wc -l)
          DIST_COUNT=$(ls dist/tools/*.html | wc -l)
          if [ "$TOOL_COUNT" -ne "$DIST_COUNT" ]; then
            echo "Mismatch: $TOOL_COUNT source tools vs $DIST_COUNT packaged tools"
            exit 1
          fi
          echo "All $TOOL_COUNT tools packaged"
```

**Official Docs:** [GitHub Actions](https://docs.github.com/en/actions), [Playwright CI](https://playwright.dev/docs/ci)

---

## ⚠️ High-Risk Items (Should Fix)

### Risk 5: Known Pre-Existing Test Failures
**Status:** `AGENTS.md` states "current working tree has known pre-existing test failures; this step is **not** green yet"

**Action Required:**
```bash
# Run tests to see actual failures
npm test

# Document each failure with:
# - Test name
# - Error message
# - Root cause hypothesis
# - Fix plan
```

**Do not deploy until test suite passes or failures are documented and accepted.**

---

### Risk 6: API Tools Need Node Server in Production
**Architecture Gap:** Static `dist/` cannot serve `/api/*` endpoints

| Deployment Model | Currency/Weather/Holidays/Pokemon Tools |
|------------------|------------------------------------------|
| Static only (Caddy) | ❌ Dead (404 on `/api/*`) |
| Hybrid (Caddy + Node) | ✅ Work |

#### Options:

**Option A: Hybrid Deployment (Recommended for now)**
```
Internet → Cloudflare → Caddy (TLS, static files, /api/* proxy) → Node.js (server.js on port 9876)
```

**Caddyfile for Hybrid:**
```caddy
www.devstackio.com {
    root * /srv/devstackio/current
    encode zstd gzip
    
    header {
        # ... security headers from Blocker 3 fix ...
    }
    
    # Proxy API calls to Node server
    handle /api/* {
        reverse_proxy 127.0.0.1:9876
    }
    
    # Serve static files
    file_server
}
```

**Systemd Service for Node:**
```ini
# /etc/systemd/system/devstackio.service
[Unit]
Description=Devstackio Tools API Server
After=network.target

[Service]
Type=simple
User=deploy
WorkingDirectory=/srv/devstackio/current
Environment=PORT=9876
Environment=NAGER_API=https://date.nager.at/api/v4
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

**Option B: Static-Only (Future Migration)**
- Move API tools to client-side fetch with public CORS endpoints
- Or use serverless functions (Cloudflare Workers, Vercel, Netlify)
- Requires rewriting 4 tools: `currency-live`, `weather-live`, `holidays-live`, `pokemon-api`

---

### Risk 7: No Health Check Monitoring
**Action:** Add uptime monitoring for:
- `https://www.devstackio.com/api/health` (origin health)
- `https://www.devstackio.com/` (full stack health)

**Tools:** UptimeRobot, BetterStack, Pingdom, or Cloudflare Health Checks

---

### Risk 8: No Container/Dockerfile
**Action:** Create `Dockerfile` for reproducible deployments:

```dockerfile
# Dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY . .
EXPOSE 9876
ENV PORT=9876
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://localhost:9876/api/health || exit 1
CMD ["node", "server.js"]
```

**Build & Run:**
```bash
docker build -t devstackio-tools .
docker run -d -p 9876:9876 --name devstackio devstackio-tools
```

**Official Docs:** [Dockerfile Reference](https://docs.docker.com/reference/dockerfile/), [Node.js Docker Best Practices](https://nodejs.org/en/docs/guides/nodejs-docker-webapp/)

---

### Risk 9: Secret Management
**Issue:** `NAGER_API` env var used but no secret store

**Fix:** Use platform secret management:
- **Docker:** `docker secret create nager_api ...` + `--secret nager_api`
- **Systemd:** `EnvironmentFile=/etc/devstackio/secrets.env` (600 perms)
- **GitHub Actions:** Repository secrets → `env:` in workflow
- **Cloudflare:** Worker secrets for edge functions

---

### Risk 10: `opencode.jsonc` in Repo Root
**Risk:** Gitignored but exists; may contain API keys

**Action:**
```bash
# Verify it's gitignored
git check-ignore opencode.jsonc
# Should return the path

# If it has secrets, rotate them immediately
# Remove from history if ever committed:
# git filter-branch --force --index-filter \
#   "git rm --cached --ignore-unmatch opencode.jsonc" \
#   --prune-empty --tag-name-filter cat -- --all
```

---

## 📦 Architecture Decision: Static vs Hybrid

| Mode | Works | Broken | Effort to Fix |
|------|-------|--------|---------------|
| **Dev (`npm run dev`)** | All 184 tools + 4 API tools | — | — |
| **Static `dist/` (Caddy only)** | 174 tools | **10 tools missing**, **4 API tools dead** | Fix packaging + migrate 4 API tools |
| **Hybrid (Caddy + Node)** | All tools | Requires running `server.js` behind Caddy | Add systemd/PM2 + Caddy proxy |

**The deploy README explicitly warns:** "Open gap: the API-backed tools need `server.js` running behind Caddy — a static package cannot serve `/api/*`"

### Recommended Path: Hybrid Now, Static Later

**Phase 1 (Immediate - Hybrid):**
1. Fix CSP (Blocker 3)
2. Fix packaging or deploy source directly with Node
3. Add systemd service for Node
4. Configure Caddy to proxy `/api/*` to Node
5. Add CI/CD

**Phase 2 (Future - Static):**
1. Migrate 4 API tools to client-side or serverless
2. Fix packaging to include all 184 tools
3. Deploy pure static `dist/`

---

## ✅ Pre-Deployment Checklist (from deploy/README.md)

| Step | Command | Status | Notes |
|------|---------|--------|-------|
| 1. Clean install | `npm ci` | ⚠️ Run to verify | Must pass |
| 2. Security audit | `npm audit --omit=dev --audit-level=high` | ⚠️ Run to verify | Zero high/critical |
| 3. Domain check | `npm run domain:check` | ❌ **Removed** | Rebuild the packaging pipeline |
| 4. Tests | `npm test` | ⚠️ **Known failures** | Document all failures |
| 5. Package check | `npm run package:check` | ❌ **Removed** | Rebuild the packaging pipeline |
| 6. Package | `npm run package` | ❌ **Removed** | Rebuild the packaging pipeline |
| 7. Verify `dist/` | Manual inspection | ❌ **No artifact** | Must have 184 tools once packaging exists |
| 8. Atomic deploy | `ln -sfn releases/<id> current` | ✅ Procedure documented | Test on staging first |
| 9. Post-deploy verify | HTTPS, 404s, `/package-lock.json` 404 | ⚠️ Manual | Automate in CI |

---

## 🔧 Immediate Action Plan

### Week 1: Unblock Packaging & CSP
- [ ] **Day 1:** Fix Caddyfile CSP (Blocker 3) — 30 min
- [ ] **Day 1:** Create minimal `tests/build/package-site.js` (Blocker 1) — 1 hr
- [ ] **Day 2:** Run `npm run package` and verify `dist/` has 184 tools (Blocker 2) — 30 min
- [ ] **Day 2:** Run full test suite, document failures (Risk 5) — 2 hrs
- [ ] **Day 3:** Create GitHub Actions CI (Blocker 4) — 2 hrs

### Week 2: Hybrid Deployment
- [ ] **Day 1:** Write systemd service for Node (Risk 6) — 1 hr
- [ ] **Day 2:** Update Caddyfile with `/api/*` proxy (Risk 6) — 30 min
- [ ] **Day 3:** Deploy to staging VM, verify all 184 tools work — 2 hrs
- [ ] **Day 4:** Add uptime monitoring (Risk 7) — 1 hr
- [ ] **Day 5:** Load test, security scan — 2 hrs

### Week 3: Harden & Document
- [ ] Create Dockerfile (Risk 8)
- [ ] Set up secret management (Risk 9)
- [ ] Rotate any exposed secrets (Risk 10)
- [ ] Write runbooks: deploy, rollback, incident response
- [ ] Document architecture decisions (ADR)

---

## 📚 Official Documentation References

| Topic | URL |
|-------|-----|
| **Caddy Configuration** | https://caddyserver.com/docs/caddyfile |
| **Caddy Reverse Proxy** | https://caddyserver.com/docs/caddyfile/directives/reverse_proxy |
| **Caddy Security Headers** | https://caddyserver.com/docs/caddyfile/directives/header |
| **Content Security Policy** | https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP |
| **Cross-Origin Policies** | https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cross-Origin-Embedder-Policy |
| **Node.js Deployment** | https://nodejs.org/en/docs/guides/nodejs-docker-webapp/ |
| **Systemd Service Files** | https://www.freedesktop.org/software/systemd/man/systemd.service.html |
| **GitHub Actions** | https://docs.github.com/en/actions |
| **Playwright CI** | https://playwright.dev/docs/ci |
| **npm Audit** | https://docs.npmjs.com/cli/v10/commands/npm-audit |
| **Dockerfile Reference** | https://docs.docker.com/reference/dockerfile/ |
| **Cloudflare WAF** | https://developers.cloudflare.com/waf/ |
| **Cloudflare SSL/TLS** | https://developers.cloudflare.com/ssl/ |

---

## 🎯 Success Criteria for Production Deployment

### Must Have (P0)
- [ ] All 184 tools accessible at `https://www.devstackio.com/tools/<id>.html`
- [ ] 4 API tools functional (currency, weather, holidays, pokemon)
- [ ] CSP allows fonts, scripts, API calls without console errors
- [ ] `npm test` passes (or failures documented & accepted)
- [ ] CI/CD pipeline runs on every PR
- [ ] Atomic deploy with verified rollback
- [ ] Post-deploy smoke tests pass
- [ ] `/.shots/serve.js` and `/package-lock.json` return 404

### Should Have (P1)
- [ ] Uptime monitoring with alerts
- [ ] Container image built and scanned
- [ ] Secrets in secret manager (not env files)
- [ ] Load test baseline established
- [ ] Runbooks for deploy/rollback/incident

### Nice to Have (P2)
- [ ] Static-only deployment option (migrate API tools)
- [ ] Blue-green deployment with zero downtime
- [ ] Automated visual regression tests
- [ ] Performance budgets in CI

---

## 📝 Rollback Procedure (Documented)

```bash
# On production VM
cd /srv/devstackio

# 1. Identify previous release
ls -la releases/
# e.g., releases/20261130-abc123

# 2. Atomic switch
ln -sfn releases/20261130-abc123 current.next
mv -Tf current.next current

# 3. If Caddyfile changed, restore and reload
sudo cp /etc/caddy/Caddyfile.backup /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy

# 4. Verify
curl -sf https://www.devstackio.com/api/health
curl -sf https://www.devstackio.com/tools/bmi.html | grep -q "BMI Calculator"
```

---

## 📞 Escalation Contacts

| Role | Contact | When to Escalate |
|------|---------|------------------|
| **DevOps Lead** | [TBD] | Deployment blocked > 4 hrs |
| **Security** | [TBD] | Audit failures, CSP issues |
| **Domain/DNS** | [TBD] | Cloudflare config, certificate issues |
| **On-Call** | [TBD] | Production outage |

---

## 🏁 Final Verdict

> **Current State:** Development-ready, **Production-not-ready**
> 
> **Path to Green:** Fix 4 blockers → Run tests → Hybrid deploy → Monitor → Iterate to static
> 
> **Estimated Effort:** 2-3 engineer-days to unblock; 1-2 weeks to full production readiness

---

*Generated by DevOps Engineer skill assessment. Update this document as fixes are implemented.*
# Repository documentation design

## Intent

Make this repository understandable and maintainable for people with access to it, using GitHub's documented community-file locations and templates. The owner asked for a complete set and clarified that the repository is private.

## Approach

Add a concise root README and GitHub-recognized community files in the root; keep issue and pull-request templates in `.github/`. Link to the existing deployment runbook and site policies rather than copying them. Use the project's published contact address for reports without promising a response time or an unconfigured private-reporting feature.

## Scope

- README: purpose, setup, architecture, commands, testing, deployment pointers, contribution and support links.
- CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, SUPPORT, ACCESSIBILITY: actionable project-specific guidance.
- Two issue templates (bug and feature) and a pull-request template, with valid GitHub metadata.
- Keep the existing MIT license. No sponsorship, citation, or governance file without actual sponsor/citation/governance details.
- Repository-only documentation must remain excluded from the public `dist/` package.

## Alternatives

One giant README would bury contribution and reporting guidance and would not populate GitHub's dedicated community-file links. Copying every possible optional GitHub file would imply funding and project policies that have not been established. Separate, linked files best match GitHub's supported locations and the current release allow-list.

## Validation

Check commands and links against the repository, check template metadata and cross-links, run unit tests and `package:check`, and confirm no new documentation appears in `dist/`. Do not commit or push without a separate request.

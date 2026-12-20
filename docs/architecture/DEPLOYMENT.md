# Deployment environments

MindFlow uses two environments: local development for building and testing, and production for the deployed application. There is no separate staging environment. Test locally before deploying; the deployed application is the environment real users will access.

## Local development

Run the application and tests locally with development credentials and the Neon development branch. Use test accounts and test data. Keep production credentials and user data out of local testing.

## Production deployment target

The target is a $0 deployment while usage stays within provider free allowances. These are hosting choices, not a claim that services have already been provisioned or deployed.

| Component | Target | Role |
| --- | --- | --- |
| Web | Vercel free plan | Host the frontend. |
| API | Render free web service | Run the Express API. It can sleep when idle, delaying the first request. |
| Worker | Railway free plan | Run the separate Node.js BullMQ worker when implemented. |
| PostgreSQL | Neon production branch | Store production data separately from development. |
| Redis | Free BullMQ-compatible service, to be selected | Support the planned Redis dependencies and job queue; verify compatibility and limits before use. |

The Neon production branch exists but has not been migrated or protected. Before using it, verify the target and apply the required migrations; configure the production connection string as a secret in Render. Never put credentials in Git or logs.

Free hosting is subject to provider terms, usage limits and availability. Vercel's Hobby plan is limited to personal or non-commercial use. Render's free API can spin down. Railway's allowance and worker availability must be checked in the account and measured in practice; separating the API does not guarantee the worker remains within the free allowance. Do not silently enable paid plans or overages. Revisit these choices if production needs exceed the free tiers.

## Release and verification

Before accepting real users, establish production access controls, separate secrets and queue resources, backups and restore, deployment rollback, health checks, logs and failure alerts. Check the provider terms and the reliability required for the intended use.

For each release, run the relevant local tests and required repository checks, then deploy and verify the frontend and API against the intended production services. When background jobs are implemented, verify workspace scope, repeated delivery and worker recovery after restart. Record the deployed revision and test evidence in the relevant slice or PR. Do not use real user data for test jobs.

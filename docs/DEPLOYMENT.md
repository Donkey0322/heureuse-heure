# Deployment

Releases follow the same order as the [portfolio](https://github.com/Donkey0322/Donkey0322/blob/main/portfolio/docs/deployment.md).

|                   | Staging                                      | Live                                               |
| ----------------- | -------------------------------------------- | -------------------------------------------------- |
| Branch            | `main`                                       | `production`                                       |
| Website on Vercel | `staging.heureuse.donkeylee.com`             | `uhoh.donkeylee.com`                               |
| API on Render     | `api.staging.heureuse.donkeylee.com`         | `api.heureuse.donkeylee.com`                       |
| Render settings   | [staging.yaml](../infra/render/staging.yaml) | [production.yaml](../infra/render/production.yaml) |

Each side has its own database. Staging has been online since 2026-12-27 and the live site since 2026-12-28. [What has been checked](#what-has-been-checked) separates tested settings from assumptions.

People say and type the website's address, so it is short and easy to spell. `uh-oh.donkeylee.com` and the former address `heureuse.donkeylee.com` lead to it. The API and staging keep the former name, because nobody types those.

## Release

1. **Merge changes into `main`** with Conventional Commit titles. The [Verify](../.github/workflows/verify.yml) workflow tests them, and they deploy to staging.
2. **Review staging**, with phones if the change affects play.
3. **Run [Prepare release](https://github.com/Donkey0322/heureuse-heure/actions/workflows/release.yml)** on `main`. It commits the next version and changelog to `main`, tests that commit, opens a room on staging and then opens one PR from `automation/release` into `production`.
4. **Merge that PR with a merge commit.** Do not squash it. Merging deploys the website and the API, and interrupts running games, so never merge during an event.
5. **Wait for [Publish release](../.github/workflows/publish.yml).** Once both run the merged commit, it opens a room on the live site, tags the version and publishes the GitHub Release.

The first release is 1.0.0. After that a fix raises the last number, a feature the middle one and a breaking change the first. Only `feat`, `fix`, `perf`, `revert`, `ci` and breaking changes start a release. Others, such as `build`, `docs` or `chore`, ship with the next one. To ship them sooner, push an empty commit that names the change, for example `git commit --allow-empty -m "ci: run the live site on Node.js 26"`.

### When something goes wrong

- **Prepare release failed, or `main` has newer commits:** run it again. It replaces the release that has not shipped, including any newer commits.
- **The live site is broken:** roll back in Vercel and Render, then ship a fix through `main`. Database migrations are not rolled back, so the previous version must still work with the new tables.
- **A Render deployment timed out:** the previous version keeps running. Read the end of its log:
  - Without the line `Running 'node --import tsx src/api/main.ts'`, Render never started the server. Choose **Manual Deploy** to try again. This happened once, on 2026-12-27.
  - After `Connecting to the database`, the log says why each attempt failed. The server gives up after five attempts, about a minute.
  - After `Updating the tables`, a migration is still running or waits for a lock.
- **Publish release failed after a successful deployment:** rerun it. It never tags a version twice.
- **The project was connected to another repository:** Vercel and Render can reset the live branch to `main` without saying so. Set it back to `production` in Vercel's **Branch Tracking** and in the live Blueprint before the next push.

## One-time setup

Keep this order.

### 1. GitHub

1. Push `main`.
2. Create the branch `production` from it and push that too.
3. In **Settings > Actions > General**, turn on **Allow GitHub Actions to create and approve pull requests**.
4. In **Settings > Rules > Rulesets**, block deletion and force pushes on `main` and `production`. On `production`, also require a pull request and allow only merge commits. Do not require the Verify check there, because it does not run on release PRs. Leave direct pushes to `main` possible, because the release workflow commits the version there.

### 2. Staging API

1. In Render, choose **New > Blueprint** and select this repository, the branch `main` and the Blueprint path `infra/render/staging.yaml`.
2. Add the custom domain `api.staging.heureuse.donkeylee.com` to `heureuse-api-staging`.
3. Create the CNAME record Render shows, with the name `api.staging.heureuse`, where `donkeylee.com` is managed.

### 3. Website

1. In Vercel, import the repository with these variables:

   | Name           | Environment | Value                                        |
   | -------------- | ----------- | -------------------------------------------- |
   | `VITE_API_URL` | Preview     | `https://api.staging.heureuse.donkeylee.com` |
   | `VITE_API_URL` | Production  | `https://api.heureuse.donkeylee.com`         |

   Deploy once and let it fail. Vercel treats a project's [first deployment](https://vercel.com/docs/deployments/environments#first-deployment) as the live site, whatever its branch, and the build refuses to publish `main` there. Later pushes to `main` go to staging.

2. In **Settings > Environments > Production > Branch Tracking**, choose `production`.
3. In **Settings > Domains**, add `uhoh.donkeylee.com` for Production, and `staging.heureuse.donkeylee.com` for Preview with the Git branch `main`. Create the DNS records Vercel shows. Then add `uh-oh.donkeylee.com` and `heureuse.donkeylee.com`, each with a permanent redirect (308) to `uhoh.donkeylee.com`.
4. Keep **Enable access to System Environment Variables** on. The build and the release checks use them.
5. Redeploy `main`, then open staging in a private window. If Vercel asks for a login, turn off **Vercel Authentication** in **Settings > Deployment Protection**. Otherwise guests cannot join and the release check fails. [vercel.json](../vercel.json) keeps other branches from being deployed.

### 4. Check staging

```sh
pnpm check:deployment https://staging.heureuse.donkeylee.com https://api.staging.heureuse.donkeylee.com --limits
```

This opens a room, joins it, measures commands and tries to evade the limit on wrong PINs. Afterwards your network cannot join rooms for a minute. During that minute, join a room from a phone on mobile data. That must still work. See [Client addresses](#client-addresses) if either part fails.

Staging is enough for playtests. The next step is only needed for a live site.

### 5. Live site

The database costs money from this step on. Before you deploy, check that Render shows a disk of 1 GB. If it shows 15 GB, `diskSizeGB` is missing on `production`, and a disk cannot be made smaller later.

1. In Render, create a second Blueprint with the branch `production` and the Blueprint path `infra/render/production.yaml`.
2. Add the custom domain `api.heureuse.donkeylee.com` to `heureuse-api` and create its CNAME record, with the name `api.heureuse`.
3. If Vercel shows **Invalid Configuration** for `uhoh.donkeylee.com`, create the CNAME record it asks for, with the name `uhoh`.
4. Follow [Release](#release) to ship 1.0.0. Publish release fails if the API or its certificate is not ready within 25 minutes. Rerun it then.

## Variables

| Where  | Name               | Meaning                                                                                                                                                              |
| ------ | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel | `VITE_API_URL`     | Address of the API, built into the website.                                                                                                                          |
| Render | `DATABASE_URL`     | Set by the Blueprint.                                                                                                                                                |
| Render | `CLIENT_ORIGIN`    | Addresses of the website, separated by commas.                                                                                                                       |
| Render | `CLIENT_IP_HEADER` | Header that holds the client's address. See below.                                                                                                                   |
| Render | `REDIS_URL`        | Only needed for more than one API instance.                                                                                                                          |
| GitHub | `RELEASE_TOKEN`    | Optional secret. A token for this repository with write access to contents, pull requests and workflows. Add it only if GitHub refuses the release branch or the PR. |

### Client addresses

The API limits wrong PINs, new rooms and open connections per address, so it must know the client's address. Render does not document which header holds it. The settings use Cloudflare's `CF-Connecting-IP`, because Render's traffic passes through Cloudflare. On staging, Cloudflare refused requests that forged it, and other forged headers had no effect. If that changes:

- **`--limits` reports that wrong PINs were let through.** Clients can forge the header. Change `CLIENT_IP_HEADER`.
- **The phone on mobile data is refused too.** Everyone shares one address, so the header is missing. Change `CLIENT_IP_HEADER`.

### Security headers

[vercel.json](../vercel.json) sends a Content-Security-Policy with every page. The browser then loads and contacts only what it lists. Add an address there before the website uses another API, image host or font. `pnpm preview` and the browser tests use the same headers, and `check:deployment` fails if the policy does not allow the API. The policy also blocks Vercel's toolbar on staging.

### Search engines and link previews

[index.html](../index.html) holds the title, the description and the picture that chats show for a link, and [zh.html](../zh.html) the same for the Chinese pages below `/zh`. `preview.jpg`, `preview-zh.jpg`, `robots.txt` and `sitemap.xml` are in `public`. They all name the live address, so change them together with it. Staging names the live address as the original too, which asks search engines to list only that one.

### Old rooms

The API deletes rooms 30 days after they end, with everything guests wrote. Only a database backup can bring them back. `ROOM_KEPT_MS` in [rooms.ts](../src/api/services/rooms.ts) sets the time.

## Before a real event

- **Use a paid API.** The free one sleeps after 15 minutes without traffic, takes about a minute to wake and can restart at any time. In `production.yaml`, change the service to `0.5c-512mb` and release that change.
- **Check Vercel's terms.** The free Hobby plan is for [personal, non-commercial use](https://vercel.com/docs/limits/fair-use-guidelines).
- **Rehearse** with real phones on the venue's network.

Staging's free database [expires after 30 days](https://render.com/docs/free) and is deleted 14 days later. Create a new one then. It only holds test rooms.

## What has been checked

Checked on 2026-12-25 and 2026-12-26 on macOS, with the install, build and start commands from the settings in clean copies of the repository:

- All settings match the schemas that Render and Vercel publish, and actionlint accepts the workflows.
- The release script picks versions, resumes and replaces a release correctly in a test repository.
- With the production website and the API on different origins, seven browser tests passed in Chrome.
- `check:deployment` passed. It also reported a forgeable address header, a website built for another API and a website missing from `CLIENT_ORIGIN`.

Checked on 2026-12-27 on the hosted services:

- The Verify workflow passed on GitHub.
- Render built and started the staging API from its Blueprint. A room opened, a guest joined and live updates arrived.
- Forged addresses did not evade the limit on wrong PINs.
- Vercel deploys `main` to the staging website. In Chrome, a host and four simulated players played a round there, fixed a score, left and returned, and closed the room.
- Commands took about 250 ms from the development computer.

Checked on 2026-12-28 on the hosted services:

- Prepare release and Publish release shipped 1.0.0, and Publish release opened a room on the live site.

Checked on 2026-12-29 on the hosted services:

- After Vercel and both Render Blueprints were connected to a new repository, rooms opened on staging and on the live site.
- 1.1.2 moved both sides to Node.js 26. Render's logs show 26.15.1 for both APIs, and Publish release opened a room on the live site.
- Guests on different networks have separate limits. On staging, a phone on another network joined a room while the development computer's network was refused for wrong PINs.

Not checked yet:

- Waking a sleeping server, response times on mobile networks and real phones.

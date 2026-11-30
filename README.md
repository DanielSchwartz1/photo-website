# photo-website

Daniel Schwartz's photography portfolio — a static site (horizontal infinite
carousel + a small "archive" grid) deployed to a k3s cluster via ArgoCD.

## Repo split: this holds code, not photos

This repo (public, on GitHub) contains the site's HTML/CSS/JS, the
`Dockerfile`, the Helm chart, and the ArgoCD Application manifest — **no
actual photos**. `app/images/` and `app/archive/` only hold a `.gitkeep`
placeholder here; see `.gitignore`.

The real photos live in a **separate, private Forgejo repo**
(`photo-website-content`, not published here), which also owns the build
pipeline. That pipeline checks out this repo's code, merges in the private
photos, pulls
in the legal pages from the private `personal-legal-docs` GitHub repo,
builds the Docker image, and pushes it to Harbor. See that repo's README
for the full pipeline.

This repo never builds or pushes an image itself — there is deliberately no
GitHub Actions workflow here anymore, to avoid ever pushing a photo-less
image to Harbor and clobbering the real one.

## Deployment flow

```
Forgejo (private photos repo)
  → Forgejo Actions: checkout photo-website (this repo, public)
                    + merge in private photos
                    + pull impressum/dataprivacy from personal-legal-docs (private)
                    + docker build (compresses/resizes photos, strips metadata)
  → push image to Harbor (harbor.schwartzdaniel.de/private/photo-website)
  → ArgoCD Image Updater notices new digest
  → patches the live ArgoCD Application directly (write-back-method: argocd)
  → k3s redeploys
```

No step here commits back to this GitHub repo — routine photo updates never
touch it after the initial setup.

## Local structure

```
app/            static site (index.html, contact.html, impressum.html,
                dataprivacy.html, style.css, app.js)
app/images/     carousel photos — EMPTY in this repo, filled at build time
app/archive/    archive-grid photos — EMPTY in this repo, filled at build time
Dockerfile      multi-stage build: resizes/compresses photos, strips EXIF,
                generates images.json/archive's manifest, serves via nginx
helm-chart/     Helm chart ArgoCD deploys
argocd/         ArgoCD Application manifest (apply manually once)
```

## Local preview

Since there are no photos here, `python3 -m http.server` from `app/` will
show empty carousel/archive sections — that's expected. To preview with
photos, drop some test images into `app/images/` and `app/archive/`
locally (they're gitignored, so this is safe) before serving.

# Kingpost website source

This branch holds the files the kingpost.llc site is built from. The live site is the `main` branch (GitHub Pages).

- Edit `src/Main.dc.html` (home page), `src/Privacy.dc.html`, `src/Terms.dc.html`.
- Intro animation: `boot/boot.html` and `boot/boot_body.html`.
- Videos and images: `media/`.
- Build: `bash rebuild.sh` (python3 + playwright). Output goes to `out/`.
- Publish: copy everything in `out/` to the `main` branch (keep `.nojekyll` and `CNAME`), test, then push.

Rules: never publish without Akeem's OK. No internal costs, no phone number on the home page, pricing hidden until a path is picked.

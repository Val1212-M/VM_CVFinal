# What a README must do (GitHub Docs)

**Source:** GitHub Docs, *About the repository README file*:
https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes
(retrieved 2026-12-10)

## Facts
- A README tells people "why your project is useful, what they can do with your project, and how they can use it".
- README files "typically include information on":
  - What the project does
  - Why the project is useful
  - How users can get started with the project
  - Where users can get help with your project
  - Who maintains and contributes to the project
- GitHub looks for the README in `.github/`, then the repository root, then `docs/`. Content beyond **500 KiB** is
  truncated.
- GitHub builds a table of contents from headings automatically (the "Outline" menu), so a hand-written TOC is optional.
- "A README should only contain information necessary for developers to get started using and contributing to your
  project. Longer documentation is best suited for" separate pages (we use `docs/`).
- Relative links: "Relative links are easier for users who clone your repository. Absolute links may not work in clones",
  so use relative links for files in the repo. Link text must be on a single line.

## For this project
`README.md` = what it does (one sentence plus a screenshot with alt text), live demo link, privacy promise ("photos
never leave your device"), run locally (`python3 -m http.server 8080`), how it works (4 steps with links to
`docs/01-opencv-js-pipeline.md`), browser support, credits and license (OpenCV is Apache 2.0). Everything longer goes to
`docs/user-guide.md` and `docs/report.md`. Skeleton: `examples/README.template.md`.

# Shipping

- Work goes through a pull request. The `CI` workflow runs lint, typecheck, tests and the build on every PR; run `gh pr checks --watch` after opening it.
- Merging to `main` publishes the site to GitHub Pages through `deploy-pages.yml`. There is no manual deploy step. See [docs/implantacao.md](docs/implantacao.md).
- Push and PR creation need the user's yes.

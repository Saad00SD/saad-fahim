# Saad Fahim, portfolio

Live site: https://saad00sd.github.io/saad-fahim/
Dashboard: https://saad00sd.github.io/saad-fahim/admin/

React, TypeScript and Vite, hosted on GitHub Pages.

## Editing content

Use the dashboard. Everything on the page (text, roles, projects, skills, certificates, photos, CV, sections, theme colour)
comes from `public/content/content.json` and `public/uploads/`, and the dashboard edits those files.

There is no server. The first time you open the dashboard on a device, it asks for a
[fine-grained GitHub key](https://github.com/settings/personal-access-tokens/new) limited to this repository with
**Contents: Read and write**. The key is encrypted with your dashboard password and kept in that browser only.
GitHub checks the key on every save, so nobody can change the site without one. If a device is lost, delete the key on GitHub.

Publishing commits to `main` (the source) and to `gh-pages` (the live site). Changes appear in about a minute.

## Changing the code

```
git pull origin main   # get content saved from the dashboard
npm install
npm run dev            # http://localhost:8080/saad-fahim/
npm run deploy         # build and publish; stops if the dashboard has newer content
```

- `src/site`: the portfolio
- `src/admin`: the dashboard (`schema.ts` defines the forms)
- `src/shared`: content types, theme, icons

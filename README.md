# Tjorn — Minimalist Photography Portfolio (SASS + BEM)

Een lokaal aanpasbare, toegankelijke (WCAG 2.2 AA) en beveiligde (strikte CSP) statische fotografieportfolio, opgebouwd met **Dart Sass (7-1 architectuur)**, strikte **BEM-naamgeving** en semantische **CSS Design Tokens**.

## Projectstructuur

```text
/
├── index.html                      # Homepage — overzichtsgalerij (root voor GitHub Pages)
├── pages/
│   ├── personal.html               # Personal — 3-koloms masonry-galerij + lightbox
│   ├── analoog.html                # Analoog — analoge filmgalerij + lightbox
│   └── contact.html                # About & Contact — 2-koloms bio + directe contactinfo
├── assets/
│   ├── css/main.css                # Gecompileerde productie-CSS uit src/scss/main.scss
│   └── images/
│       ├── home/                   # Overzichtsfoto's voor index.html
│       ├── personal/               # Foto's voor pages/personal.html
│       ├── analoog/                # Foto's voor pages/analoog.html
│       └── contact/                # 1:1 zwart-wit portret voor pages/contact.html
├── src/
│   ├── js/
│   │   ├── theme-init.js           # No-flash light/dark thema-initialisatie (strict CSP)
│   │   └── main.js                 # 3-traps sticky header, masonry, lightbox + swipe, theme toggle
│   └── scss/
│       ├── abstracts/              # _tokens.scss, _mixins.scss, _index.scss
│       ├── base/                   # _reset.scss, _typography.scss, _themes.scss
│       ├── layout/                 # _page.scss
│       ├── components/             # _site-header, _theme-toggle, _masonry-gallery, _lightbox, _about-section
│       └── main.scss
├── scripts/dev-server.js           # Lokale Node-webserver + optionele Sass-watcher
├── CNAME                           # Custom domein voor GitHub Pages (tjorn.be)
├── .nojekyll
├── .gitignore
├── favicon.svg
├── robots.txt
└── package.json
```

## Lokaal starten & aanpassen

```bash
npm install
npm run dev          # Compileert SASS, start watcher & lokale webserver (http://localhost:3000)

# Losse SASS-commando's:
npm run sass:build   # Eenmalige build + source map
npm run sass:watch   # Automatisch hercompileren bij elke .scss wijziging
npm run sass:prod    # Gecomprimeerde productie-CSS
```

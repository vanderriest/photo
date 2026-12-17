# Tjorn — Minimalist Photography Portfolio (SASS + BEM Rebuild)

Een lokaal aanpasbare, toegankelijke (WCAG 2.2 AA) herbouw van [mattpowerphoto.com](https://www.mattpowerphoto.com/), opgebouwd met **Dart Sass (7-1 architectuur)**, strikte **BEM-naamgeving** en semantische **CSS Design Tokens**.

## Projectstructuur

```text
portfolio-site/
├── index.html                    # Personal — 3-koloms masonry-galerij + lightbox
├── 35mmfilm.html                 # 35mm film — analoge masonry-galerij + lightbox
├── about.html                    # About — 2-koloms bio + 1:1 zwart-wit portret
├── blog.html                     # Blog — horizontale blogkaarten
├── blog-post.html                # Blog detail — enkelkoloms artikelweergave
├── contact.html                  # Contact — Instagram-link + gevalideerd formulier
├── assets/
│   ├── css/main.css              # Gecompileerde CSS uit src/scss/main.scss
│   └── images/                   # Fotografie-assets (vervang door eigen foto's)
├── src/
│   ├── js/main.js                # Masonry, lightbox, mobiele drawer, blog & formulier
│   └── scss/
│       ├── abstracts/
│       │   ├── _tokens.scss      # Kleuren, typografie, spacing, motion, breakpoints
│       │   ├── _mixins.scss      # Responsive breakpoints, focus-ring, sr-only
│       │   └── _index.scss
│       ├── base/
│       │   ├── _reset.scss
│       │   └── _typography.scss
│       ├── layout/
│       │   └── _page.scss        # .skip-link, .page, .container
│       ├── components/
│       │   ├── _site-header.scss # .site-header & .mobile-drawer
│       │   ├── _masonry-gallery.scss # .masonry-gallery
│       │   ├── _lightbox.scss    # .lightbox
│       │   ├── _about-section.scss # .about-section
│       │   ├── _blog.scss        # .blog-section, .blog-card, .blog-article
│       │   └── _contact-form.scss # .contact-section, .contact-form, .button
│       └── main.scss
├── scripts/dev-server.js         # Lokale Node-webserver + optionele Sass-watcher
└── package.json
```

## Lokaal starten & aanpassen

```bash
# 1. Installeer dependencies (Dart Sass)
npm install

# 2. Start lokale server + live SASS-compiler (http://localhost:3000)
npm run dev

# Losse SASS-commando's:
npm run sass:build   # Eenmalige build + source map
npm run sass:watch   # Automatisch hercompileren bij elke .scss wijziging
npm run sass:prod    # Gecomprimeerde productie-CSS
```

## Snel eigen stijl of content aanpassen

1. **Kleuren, typografie & witruimte**: Pas uitsluitend de CSS custom properties aan in `src/scss/abstracts/_tokens.scss` (bijv. `--color-surface-primary`, `--gallery-gutter`, `--font-family-primary`).
2. **Eigen naam & navigatie**: Wijzig `MATT POWER` in `<a class="site-header__brand">` op de HTML-pagina's.
3. **Eigen foto's toevoegen**: Plaats je JPG/WebP-foto's in `assets/images/` en voeg een `<figure class="masonry-gallery__item">` blok toe in `index.html` of `35mmfilm.html`. De masonry-grid en lightbox nemen nieuwe foto's automatisch op.
4. **Contactformulier live koppelen**: Vervang de gesimuleerde verzending in `src/js/main.js` (`initContactForm`) door een `fetch()` naar bijv. Formspree, Basin of je eigen backend.

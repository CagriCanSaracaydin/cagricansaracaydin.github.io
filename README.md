# Personal Portfolio

React portfolio for Cagri Can Saracaydin, published at [cagricansaracaydin.github.io](https://cagricansaracaydin.github.io).

## Local Development

Use Node.js 22.12+ (22.x) or 24.x for the build and test tools.

```bash
npm install
npm start
```

The Vite development server runs at `http://localhost:5173` with hot reload.

## Validation

```bash
npm test           # Interactive Vitest watch mode
npm run lint       # Check JavaScript and React rules
npm run test:ci    # Run the test suite once
npm run build      # Create an optimized production bundle
npx playwright install chromium # Install the browser for local smoke tests
npm run test:smoke # Check the built site in Chromium
npm run serve      # Serve build/ at http://localhost:5000
```

## Content and Assets

Portfolio content is stored directly in the components under `src/components/`. Update the matching metadata in `index.html` and `public/sitemap.xml` when experience or education changes.

Components serve committed assets from `public/images/optimized/` through `OptimizedImage`. To replace images:

1. Put PNG or JPEG source files in the ignored `source-images/` directory, which is kept outside `public/` so it is never published.
2. Keep the existing base filenames referenced by the components.
3. Run `node scripts/optimize-images.js`.
4. Review and commit the regenerated files in `public/images/optimized/`.

Downloadable resumes and certificates live in `src/files/` and are bundled with hashed filenames.

## Deployment

```bash
npm run deploy
```

The deploy command builds the application and publishes `build/` to the `gh-pages` branch. The Google Analytics measurement ID is configured in `src/utils/analytics.js`; its script loads after the page load event. The Content Security Policy in `index.html` restricts resource origins, and Vite hashes the inline structured data and critical CSS during the build. The optional `VITE_ANALYTICS_ENDPOINT` build variable can receive Web Vitals and must not contain secrets. An external endpoint also needs its origin added to the policy's `connect-src` directive.

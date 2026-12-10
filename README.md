# SkillPass Space — Marketplace Registry

> **Central Hub & Full App Downloads:** [github.com/superskiller/skillpass-space](https://github.com/superskiller/skillpass-space)

Official community & first-party catalog of **SkillPass Space** modules (`*Pass`), light widgets, workspace templates, data sources, and webshops.

- **Live Index Endpoint:** `https://superskiller.github.io/marketplace-registry/index.json`
- **Module SDK:** [`superskiller/pass-sdk`](https://github.com/superskiller/pass-sdk)

---

## Submitting a New Module (External Developers)

You do **not** need access to the full `skillpass-space` source code!

1. Fork this repository and add a folder: `manifests/<your-module-id>/manifest.json`.
2. Ensure your manifest follows [`schema/manifest.schema.json`](schema/manifest.schema.json) and passes all **5 Automated QA & Store Compliance Gates**:
   - **Schema & SemVer:** valid `id`, `kind`, `name`, `version`, `runtimeMode`, `commerceKind`.
   - **Transport Security:** `web_iframe` and `external_browser` modules must serve over `https://` only.
   - **Store Compliance (Apple 2.5.2 / Google Play):** third-party developers use `web_iframe`, `external_browser`, or `declarative_json` (`native_bundled` is reserved for verified first-party modules).
   - **Commerce Classification:** `digital_goods` entries are automatically hidden inside iOS/Android Store builds; `physical_goods` open in the system browser.
   - **Least-Privilege Permissions:** declare only valid `@skillpass/pass-sdk` scopes.
3. Open a Pull Request. Once CI checks pass and maintainers merge, GitHub Pages immediately publishes the updated `index.json` to all SkillPass Space clients **without requiring an App Store / Play Store update**.

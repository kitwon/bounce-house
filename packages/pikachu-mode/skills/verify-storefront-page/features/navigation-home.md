# Navigation, home and content pages

Shoppers reach the catalog and information pages through desktop navigation or the mobile menu,
return home with the logo, read merchant sections and announcements, and interact with configured
content sections.

**Service scope.** Shop drives staging through `agent-browser`; LES drives the owned local process
through the Playwright fixture. Decide the owner first —
[which service owns this page](../references/service-identity.md). Menu/logo/announcement behaviour
is shared; content sections and their controls are proven on the LES recipe, where the local render
is the subject.

## Shop service — staging Shop page through agent-browser

Shoppers reach the catalog and information pages through desktop navigation or the mobile menu, return home with the logo, and read merchant sections/announcements.

### Sub-features

- `home-render`: sections, typography, images, and footer render without layout breaks.
- `nav-desktop`: menu links lead to intended pages; logo returns home.
- `nav-mobile`: menu opens, links navigate, and panel dismisses.
- `announcement`: previous/next controls change the displayed announcement when multiple exist.

### How to get to it (user POV)

- Open the shop homepage or choose the header logo from another page.
- Desktop: choose `Shop All`, `About`, or another configured menu link.
- Mobile: open the menu icon, then choose the corresponding link.
- Use `Previous Announcement` / `Next Announcement` at the top when present.

### Driving it with agent-browser

Preconditions: Launch/Doctor pass, matching delivery proof is ready, English Kingsman navigation is active.
A revamped header (`use_revamped_header`) renders `.header--desktop` / `.header--mobile` from the
theme's global section header instead of the `.NavigationBar` markup, so each selector below lists
both headers.

- **Homepage.** `agent-browser open "$SHOP_URL/"`; `agent-browser wait ".NavigationBar.mod-desktop .NavigationBar-logo, .header--desktop .header__logo:visible"`; capture before screenshot/snapshot. Sections and footer must be visible, images loaded, and edited content/styles observable.
- **Desktop menu.** `agent-browser find role link click --name "Shop All"`; `agent-browser wait --url "**/products*"`; require `View All` and product links. Use current snapshot for `About`; confirm its actual destination/content.
- **Logo.** `agent-browser click ".NavigationBar.mod-desktop .NavigationBar-logo, .header--desktop .header__logo:visible"`; `agent-browser wait --url "$SHOP_URL/"`; original homepage content returns.
- **Mobile menu.** `agent-browser set viewport 390 844`; `agent-browser click ".NavigationBar.mod-mobile .sl-menu-panel-toggle, .header--mobile .sl-menu-panel-toggle"`; `agent-browser snapshot -i`; select the now-visible `Shop All` link ref with `agent-browser click`, then wait for catalog URL/content. Reopen and dismiss the panel using its visible close control; underlying page remains usable.
- **Announcements.** `agent-browser find role button click --name "Next Announcement"`, then `Previous Announcement`; capture displayed text before/after. Require actual content transition, not only button click success.
- **Proof.** Capture each affected entry point and viewport using Evidence in SKILL.md; record resulting URLs and edited section/computed style.

### Gotchas

- Both desktop/mobile DOM exist; scope selectors to active navigation. Resnapshot after viewport changes.
- Menu labels/content are merchant-configured. Missing announcements or optional links are blocked, not invented.
- Newsletter `Subscribe` sends real data; inspect presentation only unless separately authorized.
- An unmodified staging homepage does not prove uploaded templates or local CSS loaded.

## LES service — local LES process through the Playwright fixture

Shoppers read homepage/advanced-page content and interact with configured sections across desktop and mobile.

### Sub-features

- `content-page`: home and advanced-page entry render real configured text/media through local LES.
- `content-responsive`: sections and controls stay usable at desktop and 390x844.
- `content-accordion`: pointer/keyboard open and collapse the configured answer.
- `content-slideshow`: controls select another slide and expose its intended link.

### How to get to it (user POV)

- Open the storefront root or choose Home.
- Choose New Page_original in default store navigation, reaching `/pages/new-page-original`.
- Scroll to a configured accordion/slideshow on either page.

### Driving it with Playwright

Preconditions: owned LES passes Doctor; page contains the section under test. Default home has slideshow/text; accordion availability must be checked.

- **Root smoke.** Run `les/scripts/run.sh` from the verify-storefront-page skill with `LES_REPO_ROOT` and the https staging `VERIFY_URL` (the old `.agents/skills/verify-themes/scripts/run.sh` path no longer exists in the LES repo). Require real local render HTTP 200, matching theme, visible sections, and desktop/mobile evidence.
- **Advanced page.** Use `await themeE2E.goToSlineLocal({ ...scenario, url: new URL('/pages/new-page-original', scenario.url).href });`. Assert that page's real heading/text against Liquid. When navigation changes, also click `page.getByRole('link', { name: 'New Page_original', exact: true })` and require fresh local rendering at the destination.
- **Lazy content.** Use `await page.locator('.shopline-section').last().scrollIntoViewIfNeeded();`. Assert the target section's actual text/media visible and capture its viewport, not only the page top.
- **Accordion pointer.** Use `const item = page.locator('lazy-accordion [data-accordion-item]').first(); await item.locator('[data-accordion-trigger]').click(); await expect(item.locator('[data-accordion-body]')).toBeVisible();`. Check actual answer text, click again, and require hidden body.
- **Accordion keyboard.** Focus `[data-accordion-trigger]`, then `press('Enter')`; repeat `press('Space')` separately. Require the same visible answer transitions as pointer entry. Capture both actions and states.
- **Slideshow arrows.** Within the chosen `slideshow-component`, click `.slideshow__next-button`, then `.slideshow__prev-button`. Require a different visible slide/title/media and return to the original slide. These arrows exist only for the configured button style.
- **Slideshow indicators/thumbnails.** Click a visible `.slideshow__page-button[data-index="1"]` within that component. Require the corresponding slide and active indicator; inspect `.slideshow__text-button` href and follow it when links change. Cover each affected configured control style.
- **Responsive proof.** Use `await page.setViewportSize({ width: 390, height: 844 });`, repeat affected actions, and save screenshot/ARIA states. Require no clipped text/buttons or missing target content.

### Gotchas

- Sample Product Name cards on default home do not prove catalog/cart behavior.
- Body bridge retains staging header/footer; content smoke does not prove full-page layout/header migration.
- Missing configured sections block those scenarios. Request a suitable seeded page instead of inserting HTML or modifying store settings.
- Scroll lazy/reveal sections before judging full-page screenshots. Capture relevant visible sections after their media finishes loading.

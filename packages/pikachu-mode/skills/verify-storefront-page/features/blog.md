# Blog

Shoppers browse posts, navigate lists and categories, read articles, and follow configured
related-product links.

**Service scope.** The LES recipe is the maintained one: the local render is the subject and the
staging bridge is the data source. A Shop-served blog page answers the same behaviour through the
Shop recipe conventions in [the map](README.md). Decide the owner first —
[which service owns this page](../references/service-identity.md).

## Recipe

Shoppers browse posts, navigate lists/categories, read articles, and follow configured related-product links.

### Sub-features

- `blog-list`: real post titles/excerpts and pagination render.
- `blog-category`: category choice changes list/breadcrumb.
- `blog-article`: list/direct entries show the same article title/body/date.
- `blog-related-product`: related card opens the corresponding product.

### How to get to it (user POV)

- Open `/blog/posts` or a configured blog navigation/section link.
- Choose a visible category or pagination control.
- Choose a post card; direct article URL uses `/blog/posts/` plus its observed handle.
- Choose a related product where enabled.

### Driving it with Playwright

Preconditions: published seeded posts; categories, multiple pages, and related products when needed by the affected scenarios.

- **List.** Use `await themeE2E.goToSlineLocal({ ...scenario, url: new URL('/blog/posts', scenario.url).href });`. Require real `.PostList .js-posts-title` text/excerpts, not only an empty `.blog-box` shell.
- **Article link.** Read title/href from `page.locator('.PostList .List-item a').first()`, click it, observe destination local rendering, and require matching `h1.Post-title` plus visible `.Post-content` text/media. Repeat direct URL entry through the fixture when article rendering changes.
- **Category/pagination.** Inspect current category names and `page.locator('.pagination a')`; click the actual configured destination. Require changed titles/category/breadcrumb and retained preview/local mode. Save before/after list state.
- **Related product.** If `.ProductDetail-relatedProducts` exists, choose its observed product link. Assert corresponding detail title/identity using the product recipe; adding to cart is unnecessary for navigation proof.
- **Responsive article.** At 390x844, scroll through actual article content/media and capture targeted screenshots/ARIA alongside desktop.

### Gotchas

- Blog revamp/categories/related products are feature-gated. Missing published posts block coverage; injected HTML does not replace them.
- Pagination appears only with enough posts; lazy media requires scrolling.
- Green local list rendering does not prove the destination article or product. Require fresh bridge evidence for affected destination paths.

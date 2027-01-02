# Sites by Max

Source for [sitesbymax.com](https://sitesbymax.com), a static site hosted on Cloudflare Pages. Merging to `main` deploys it.

## Setup

```
npm install
npm run build
```

The build writes to `dist/`. Anything new that needs publishing has to be listed in `HTML_FILES` or `PASSTHROUGH` in `build.js`.

---

## Session notes: SEO audit, January 1, 2027

These notes come from a Claude Code session on my other computer, so I can pick up where I left off.

### Done and live

**[PR #10](https://github.com/iammaxlichter/sitesbymax/pull/10): audit fixes**
- Linked to the pressure washing page from the homepage's "who it's for" list and below the client cards
- Changed the business schema to `Organization` and removed properties that didn't apply
- Pointed the privacy page links at `/` instead of `index.html`, which redirected
- Gave the privacy and 404 pages an H1
- Moved unused images to `backup/unused-assets/`, which isn't published
- Updated the privacy page's sitemap date

**[PR #11](https://github.com/iammaxlichter/sitesbymax/pull/11): copy and alt text**
- Replaced the unsourced agency price range in the homepage FAQ
- Wrote more descriptive alt text for the client screenshots

**[PR #12](https://github.com/iammaxlichter/sitesbymax/pull/12): Martin Property Care**
- Replaced the screenshot that showed an expired July offer
- Updated the homepage card, since they now do more than pressure washing

### Search Console status on January 1, 2027

- Property verified and sitemap submitted
- Homepage: indexed
- `/pressure-washing-websites`: "Discovered - currently not indexed". This is normal for now. Google knows about the page but hasn't crawled it yet.
- Indexing requested for both pages

### To do

- [ ] **Write the first case study page.** Biggest opportunity left. Martin Property Care is a good candidate. Needed: what they had before, what they needed, what was built, how long it took, any results they've actually shared, and their OK to publish it.
- [ ] **Around January 8, recheck `/pressure-washing-websites` in Search Console.** If it still says "Discovered" after three or four weeks, add more links to it. If it says "Crawled - currently not indexed", the page itself may need work.
- [ ] **Decide on the Meta Pixel line in the privacy policy.** It says the site may use the pixel, but there isn't one in the code and the security policy in `_headers` would block it. Set it up or remove the line.
- [ ] **Cloudflare: turn off Email Address Obfuscation.** It makes email links look broken to crawlers. The tradeoff is possibly more spam.
- [ ] **Cloudflare: redirect `sitesbymax.pages.dev` to `sitesbymax.com`.** Low risk for now, because canonicals already point to the main domain.
- [ ] **Update the homepage About section.** It still calls Martin Property Care a "pressure washing business"; the card says "property care business".
- [ ] **Check the site on a phone.** Only desktop screenshots were checked.
- [ ] **Optional: make a few headings more specific,** such as "Fair questions." and "You risk nothing. Seriously."

### Good to know

- `/assets` is cached for a year. When replacing an image, give it a new filename, as with `martin-preview-v2`.
- Don't invent reviews, clients, results or business facts.
- Git ignores `sitesbymax.com-audit/` (the July 2026 audit) and `.claude/`, so neither comes with a pull.

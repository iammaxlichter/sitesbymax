# Sites by Max

Source for [sitesbymax.com](https://sitesbymax.com), a static site hosted on Cloudflare Pages. Merging to `main` deploys it.

## Setup

```
npm install
npm run build
```

The build writes to `dist/`. Anything new that needs publishing has to be listed in `HTML_FILES` or `PASSTHROUGH` in `build.js`.

On a new computer, also set up:

- **[Node.js](https://nodejs.org) 22.19 or newer.** The build works on older versions, but the current Wrangler and Lighthouse don't.
- **[GitHub CLI](https://cli.github.com).** Run `gh auth login` once, so Claude Code can open and merge pull requests.
- **Cloudflare sign-in (optional).** Run `npx wrangler login`. It can manage Pages and Workers, but DNS and redirects have to be changed in the Cloudflare dashboard.

`npm install` warns about one moderate issue in esbuild. It only affects esbuild's development server, which this project doesn't use.

---

## Session notes, January 1, 2027

These notes come from Claude Code sessions on my other computers, so I can pick up where I left off.

### Fix first

Found by testing the homepage the way a visitor would use it. **None of these are fixed yet.** The quiz only shows once per browser, so test in a private window.

- [ ] **The quiz can lose leads.** `submitQuizLead()` in `script.js` says "Talk soon" without checking that the message was sent. It also saves `sbm_quiz_lead`, so the contact form tells the visitor there's no need to fill it out, on that visit and later ones. This could happen on a bad connection or past the form service's monthly limit.
  - See it: start the quiz, set the network to Offline in the browser's dev tools, then finish it.
  - Fix: wait for the response and check `success` before thanking them or saving `sbm_quiz_lead`. If it fails, keep their answers and let them try again. The contact form already works this way.
- [ ] **The quiz blocks the contact form.** It opens after 6 seconds or 300px of scrolling, takes keyboard focus and traps Tab. On a phone, tapping "Get a free preview" opens it over the email, phone and message fields. On a computer, pressing Tab in the contact form jumps to the quiz.
  - Fix: don't open it once someone heads for the contact section, don't move focus or trap Tab, and remove `aria-modal="true"`, since the page behind it still works.
- [ ] **Most of the homepage disappears if the browser blocks all cookies or JavaScript.** `script.js` reads `localStorage` without a `try/catch`, so it crashes before it shows the `.reveal` sections or connects the contact form.
  - See it: block all cookies in Chrome's settings and reload.
  - Fix: wrap the `localStorage` calls the way `js/theme.js` does, and only hide `.reveal` sections when the script is running. To send without JavaScript, the form also needs a plain `action`, and `form-action` in `_headers` has to allow Web3Forms.
- [ ] **Smaller accessibility fixes**
  - Screen readers don't announce the quiz's error messages (`qPhoneError`, `qEmailError`). Add `role="alert"` and connect them to their fields with `aria-describedby`.
  - The quiz's "skip" button is labelled "Dismiss this". The label should include the word people see, so voice control works.
  - There's no "skip to content" link, so keyboard users tab through seven items first.
  - With the browser's text size doubled, all three pages scroll sideways on a phone. In a quick test, `overflow-wrap: anywhere` on `body` fixed the privacy and pressure washing pages, but only partly fixed the homepage.

### To do

- [ ] **Write the first case study page.** Biggest opportunity left. Martin Property Care is a good candidate. Needed: what they had before, what they needed, what was built, how long it took, any results they've actually shared, and their OK to publish it.
- [ ] **Around January 8, recheck `/pressure-washing-websites` in Search Console.** If it still says "Discovered" after three or four weeks, add more links to it. If it says "Crawled - currently not indexed", the page itself may need work.
- [ ] **Use an email address at `sitesbymax.com`.** The domain's mail already points to IONOS, so there may be a mailbox there. Gmail [can still send from it](https://support.google.com/mail/community-guide/481710170/send-mail-as-for-third-party-accounts-is-staying-in-gmail-pop-gmailify-still-retiring-jan-2027?hl=en). Don't turn on Cloudflare Email Routing while IONOS handles the mail, because they can't run together. Then update the address on the homepage, pressure washing page and privacy page.
- [ ] **Add a DMARC record.** It helps stop people faking email from the domain. Cloudflare's [DMARC Management](https://developers.cloudflare.com/dmarc-management/) is on all plans.
- [ ] **Optional: redirect `sitesbymax.pages.dev` to `https://sitesbymax.com`.** `_headers` already marks that address `noindex`. In the Cloudflare dashboard, use Bulk Redirects with a 301, and turn on preserve query string, subpath matching and preserve path suffix.
- [ ] **Optional: update Martin Property Care on the pressure washing page.** It still says "pressure washing business", while the homepage says "property care business". Left alone because that page is about pressure washing.

### Tools to try

These all have a free option.

- **[UptimeRobot](https://uptimerobot.com/free-uptime-monitoring/):** alerts when a site goes down. 50 monitors, checked every 5 minutes, business use allowed. Good for client sites too. Domain expiry alerts are paid.
- **[Accessibility Insights](https://accessibilityinsights.io/docs/web/getstarted/fastpass/):** browser extension with guided keyboard checks, the kind that catch the quiz problem above.
- **[NVDA](https://www.nvaccess.org/):** Windows screen reader, for hearing the site as a blind visitor would.
- **Search Console's AI report:** how often the site shows up in Google's AI answers. [Open to all sites](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports) since August 2026.
- **[Bing Webmaster Tools](https://www.bing.com/webmasters):** shows when [Copilot and Bing's AI cite a page](https://searchengineland.com/bing-webmaster-tools-ai-performance-report-468751).
- **[Microsoft Clarity](https://clarity.microsoft.com):** heatmaps and visit recordings, including how people use the quiz. It sets cookies, so the privacy policy and the security policy in `_headers` would need updating, and [UK and EU visitors have to consent](https://learn.microsoft.com/en-us/clarity/setup-and-installation/consent-mode).
- **[Playwright with axe](https://playwright.dev/docs/accessibility-testing) and [Lighthouse CI](https://web.dev/articles/lighthouse-ci):** accessibility and speed checks on every pull request. `quiz-test.js` is already written for Playwright, but Playwright isn't in `package.json`.
- **[Chrome DevTools plugin for Claude Code](https://github.com/ChromeDevTools/chrome-devtools-mcp):** lets Claude run checks in a real browser. Install it with `/plugin marketplace add ChromeDevTools/chrome-devtools-mcp`, then `/plugin install chrome-devtools-mcp@chrome-devtools-plugins`. It sends usage statistics unless that's turned off.

Design ideas:

- **CSS scroll animations** have [worked in all major browsers](https://www.infoq.com/news/2026/12/firefox-159-scroll-animations/) since October 2026, and could replace the fade-in script.
- **[Page transitions](https://brainstormsandraves.com/css/view-transitions-2026/)** animate moving between pages with a few lines of CSS. Browsers without support just load the page normally.

### Not worth doing

- **Accessibility widgets** such as accessiBe or UserWay. About 24% of sites [sued over accessibility in the first half of 2026](https://www.ecomback.com/ada-website-lawsuits-recap-report/2026-mid-year-ada-website-lawsuit-report) already had one.
- **Google Business Profile.** [Online-only businesses don't qualify](https://support.google.com/business/answer/13763036) unless they meet clients in person.
- **More work on `llms.txt`.** Google says it [neither helps nor hurts](https://developers.google.com/search/docs/appearance/ai-features) rankings.
- **Moving from Cloudflare Pages to Workers.** Cloudflare recommends Workers for new projects, but there's no deadline for existing sites.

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

**[PR #13](https://github.com/iammaxlichter/sitesbymax/pull/13): About section and privacy policy**
- Called Martin Property Care a "property care business" in the homepage About section
- Removed the Meta Pixel section from the privacy policy, since the site doesn't use it

**[PR #14](https://github.com/iammaxlichter/sitesbymax/pull/14): remaining audit items**
- Stopped Cloudflare from hiding email addresses from crawlers, using `email_off` comments
- Marked `sitesbymax.pages.dev` as `noindex`
- Changed two homepage headings to "See your website before you pay." and "Small business website questions."
- Fixed "(optional)" dropping below "Phone" in the contact form

### Test results on January 1, 2027

- Lighthouse 13.9.1, homepage: 100 for performance, accessibility, best practices and SEO. Lighthouse 12 shows 92 for SEO because it doesn't recognize Cloudflare's `Content-Signal` line in `robots.txt`. Ignore that.
- axe: no problems on any page in light or dark mode, apart from the quiz's "skip" button
- No broken links, and the layout holds down to 320px wide

### Search Console status on January 1, 2027

- Property verified and sitemap submitted
- Homepage: indexed
- `/pressure-washing-websites`: "Discovered - currently not indexed". This is normal for now. Google knows about the page but hasn't crawled it yet.
- Indexing requested for both pages

### Good to know

- This repo is public, so keep private client details out of it.
- `/assets` is cached for a year. When replacing an image, give it a new filename, as with `martin-preview-v2`.
- Keep the `<!--email_off-->` comments around email addresses. Without them, Cloudflare hides the addresses from crawlers again.
- Don't invent reviews, clients, results or business facts.
- Git ignores `sitesbymax.com-audit/` (the July 2026 audit) and `.claude/`, so neither comes with a pull.

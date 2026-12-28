# Scout

Scout is a local job search dashboard with employer links, recruiter notes, application tracking and a companion Chrome extension for résumé autofill.

## Quick start
Double-click Launch.command on macOS with Python 3.9+ and curl. Keep Terminal open. If the server is already running, visit http://127.0.0.1:8742 instead. Stop with Control-C in its Terminal.

You can also run `python3 app.py` with Python 3.9+ and curl on your PATH. The server listens on the loopback interface.

Use Refresh to check the feeds. Results are cached for ten minutes. Ashby dates indicate publication and Lever dates indicate creation. Keyword search includes the full description. Saved jobs use browser storage. New application status changes also persist in SQLite. The dashboard depends on active listings, with local snapshots for saved Dice results. Mark applications completed on external forms manually.

The boards list in app.py accepts provider, public board slug, company name and official domain. Ashby and Lever use the board slug directly. Greenhouse and Workday require additional site configuration described below. Check each slug against the company career page. Failed feeds appear below the results. LinkedIn searches are leads. Confirm recruiter identity and responsibility with the company before sending personal information.

## Optional Lever submission
Only configure a key supplied by the corresponding employer for an authorized integration. Set LEVER_KEY_ followed by the uppercase board slug (for example LEVER_KEY_PALANTIR) in the server environment before running python3 app.py from this folder. Keep keys out of source files. Restart after changes. Use the hosted form for additional questions or consent requirements. The API button submits the entered information and PDF to Lever when you press Send application. A failed connection may leave the outcome unknown. Check before resubmitting.

https://github.com/lever/postings-api
https://developers.ashbyhq.com/docs/public-job-posting-api

## Search sources
Scout reads configured public Greenhouse, Ashby and Lever employer boards, plus the Dice candidate MCP search. No search credentials are needed. Greenhouse uses first publication dates. The boards list in app.py now also supports Greenhouse when a matching official URL is added to gh_sites. Zoox replaces the unavailable Plaid board.

Dice defaults to AI. The Remote AI jobs shortcut requests remote AI openings. After changing keywords or remote preference, press Search Dice to send those criteria to Dice. Remaining filters run locally. Each search loads up to 100 newest direct-hire results and is cached for ten minutes. Source totals are before local filters and may include duplicates across feeds. Saved Dice summaries persist locally and may become stale. Unknown employer URLs are marked unverified. Employer links may open a careers directory. Confirm eligibility and availability there.

https://developers.greenhouse.io/job-board.html
https://www.dice.com/career-advice/how-to-connect-the-dice-mcp-server-to-your-ai-assistant

## Workday
Scout searches the public careers sites of NVIDIA, Salesforce, Adobe and Capital One. Each refresh requests up to 40 recent postings and the first 20 matches each for AI and remote per employer, merging duplicate paths. Relative dates are approximate. Multi-location listings may omit remote eligibility in summary results. Open a role and choose Load full description to check details. Use the requisition number on the company careers page. Workday applications are manual.

## Employer and recruiter tracking
Select a job to see its company website, employer role or careers page, source posting and recruiter search. A site search is a discovery aid. A LinkedIn search does not confirm who handles a role. Use Edit company and recruiter to store a company domain, official role link and recruiter name or profile locally. Domain edits apply to the same employer name. Imported links use separate records. Recruiter details belong to one job. Search by domain or saved recruiter name in the main keyword field. Saving contact details does not send messages or apply.

## Exact employer links
Open http://127.0.0.1:8742/#employer-links or select Only exact employer links. At feed refresh Scout matches job IDs in employer directory links for OpenAI, Linear, Stripe and Databricks. For OpenAI it pairs the role anchor with its adjacent application link. For additional Stripe roles, use Check Stripe for exact role to verify the redirected listing ID and canonical URL. A match is based on the employer directory at refresh time. Listings can expire. Directory links, manually entered URLs, and external recruiting platforms do not count as exact employer matches.

## Geography and work arrangements
Use Country, US state and Work arrangement together. Selecting a US state sets the country to United States. Sort alphabetically by country, US state or work arrangement, with newest listings first within a group. Multi-location roles can match several places, and sort by their first alphabetical match. Locations use structured employer data plus recognizable location labels. Unspecified covers missing or ambiguous data. Check the job description for location eligibility, especially for remote work.

## Résumé autofill for Chrome
Open chrome://extensions in Chrome, enable Developer mode, choose Load unpacked and select the Autofill folder next to app.py. Pin Scout Résumé Autofill. Open its options page from Details or click Résumé profile in the popup. Import a text PDF, DOCX, TXT or pasted text and check every entry. Fix split names, missing sections, dates and order before saving. A new save replaces the previous profile.

Alternatively, open http://127.0.0.1:8742/Autofill/resume.html in Chrome and save there. In the extension popup on that page choose Import from Scout. This copies the saved profile to Chrome extension storage. Scout’s built-in Lever form can also use the browser profile. The two copies are independent. Delete each separately in its editor. No document file is stored by Scout. Profile storage is local and unencrypted.

Open the extension on an HTTPS application page. It scans the current page on opening. Select or deselect each suggestion, then use Fill selected. Repeated work or education entries match by order and require manual selection. Rescan after changing steps. The extension skips existing values, uploads, consent and unsupported fields. Cross-origin frames, nonstandard controls, image-only scans and unusual layouts may require manual entry. Sites can capture fields on input, even before submission. Review and submit yourself.

Use Mark applied in Scout for applications submitted outside Scout. New status changes and confirmed Lever submissions are recorded locally in applications.sqlite3 beside app.py with job ID, employer, role, status and update time. Earlier browser-only flags remain in that browser. No résumé is stored in SQLite. Keep the database private.

Bundled libraries include PDF.js 5.4.624 and fflate 0.8.2. Licenses are in Autofill.

# Ledgerly (Expo iOS)

Ledgerly is a native iPhone money journal. It follows the two approved scrapbook boards: pink pinstripe headers, cream dotted paper, red script headings, yellow notes, sage controls, and five tabs in the specified order. The native app lives in `mobile/`; no SwiftUI zip was available, so this implementation uses the user's written brief as its behavior specification.

## Privacy and document extraction

- Confirmed records are stored in an on-device SQLite database. Original attachments are copied into the app's persistent document directory and linked by attachment ID. No app code uploads files or connects to banks.
- iOS Vision reads text from photos and screenshots on the device. PDFKit reads selectable PDF text or renders scanned PDF pages for Vision OCR (first 10 pages). This is OCR, not a generative AI service.
- A rule-based parser suggests a transaction from a bill or multiple drafts from statement-like rows. Every draft remains editable and unconfirmed until saved. Ambiguous OCR can select the wrong merchant, date, or amount; review is essential.
- A scanned balance can prefill an existing checking, savings, credit card, loan, or brokerage account. Tap an existing account in Net Worth to update only its amount and date. Scanned balance records keep a link to the original document.
- Import review starts with compact rows and opens full editing only for a tapped row. It shows 30 rows at a time, flags duplicates, and suggests categories from merchant history or simple local rules. CSV/TSV row import is limited to 5 MB for responsive review.
- CSV and TSV import rows. Excel files remain attachments. A file attachment does not import rows. Pasted iPhone Live Text and manual entry work in the attachment review.
- A future opt-in AI parser can consume the same local OCR text and draft interface. It should require an explicit disclosure and consent before any cloud processing; this build sends nothing.
- Transaction types and categories can be added with **+**. A custom type is mapped to expense, income, refund, or transfer so totals remain meaningful. Balance types map to asset or liability. Account groups and account names are saved locally and appear as choices next time.
- The Add tab now includes **Connect email** and **Amazon orders**. These screens do not claim an active account connection. They accept pasted order or receipt text and create an editable transaction suggestion. Gmail is the first planned provider; OAuth registration, explicit read-only consent, secure token handling, and a scheduled sync service are still needed for daily mailbox updates. The Amazon storefront choice is saved locally. Amazon's documented SP-API is for sellers and vendors, so consumer purchases would be recognized from authorized order emails instead of a direct Amazon buyer API.

## Run on an iPhone simulator

Ledgerly has an iOS Vision module, so it needs its own native build. Expo Go cannot run the document scanner. On a Mac with Xcode and an iPhone simulator installed, run these commands in Terminal from the repository root:

```sh
cd mobile
npm ci
npx expo run:ios --device
```

If CocoaPods is missing, install it with `brew install cocoapods`, then run `npx expo run:ios --device` again. Expo installed CocoaPods through Homebrew on this Mac after its Ruby installer failed.

Choose the iPhone simulator in Expo's device list. The first run compiles and installs Ledgerly, then starts the Metro development server. Leave that Terminal window open while testing. If the project is already installed and you have changed only JavaScript or TypeScript, start Metro with:

```sh
cd mobile
npx expo start --dev-client
```

Press `i` in the Metro Terminal, or open Ledgerly on the booted simulator. The `--dev-client` flag targets the installed native build, which includes Ledgerly's on-device OCR module; Expo Go cannot run that module. Re-run `npx expo run:ios --device` after changing native modules or app configuration. Stop Metro with `Ctrl+C`.

If the simulator stays on **Waiting on Data Migration** or reports **Data Migration Failed**, Xcode has not finished booting that simulator. Wait for it to finish or select another available iPhone simulator with `npx expo run:ios --device`; the app cannot launch until the simulator boots. On this Mac, a fresh simulator booted and ran a previously compiled Ledgerly build after the stalled simulator service was restarted. The current source passed the JavaScript bundle checks, but a fresh native build has not yet finished.

## Run privately on a physical iPhone

You can install a development build directly from this Mac without publishing to the App Store or paying for the Apple Developer Program. In Xcode, open **Settings > Accounts** and add your Apple Account. Connect and unlock your iPhone with a cable, accept **Trust This Computer**, then turn on **Settings > Privacy & Security > Developer Mode** on the iPhone. From a local copy of this repository outside a synced cloud folder, run:

```sh
cd mobile
npm ci
npx expo run:ios --device
```

Choose your connected iPhone. If Xcode asks for a signing team, select your **Personal Team** under **Signing & Capabilities** in the generated `ios/Ledgerly.xcworkspace`, then run the command again. Keep the Mac and iPhone on the same network with Metro running while using this development build. A free Personal Team's provisioning expires after seven days, so reinstall from the Mac when it expires. A paid Apple Developer Program membership can distribute private TestFlight builds without publicly releasing the app.

If commands stall while the project is in a synced Documents folder, clone `https://github.com/sidgemPractice/Ledgerly.git` into a local folder outside iCloud Drive and run the same commands from its `mobile/` directory. This fresh-clone route was used for the checks below.

## Run checks

```sh
npm ci
node --experimental-strip-types --test tests/core.test.mjs
npx tsc --noEmit
npx expo lint
npx expo export --platform ios --output-dir build-check
```

The Add tab includes a reversible synthetic sample. The source CSV is `samples/synthetic-transactions.csv`. The sample tests Wedding expenses across Shopping and Transport, a refund, a transfer, income, and dated balance changes. Tap **Remove synthetic sample** to remove only sample records.

## Native build and delivery

`eas.json` has an unsigned iOS simulator profile and a production profile. The Expo project is [@theaigirll/ledgerly](https://expo.dev/accounts/theaigirll/projects/ledgerly). A simulator build can test UI without Apple signing, but installation on a physical iPhone through TestFlight requires an Apple Developer Program membership and Expo account access. No TestFlight submission or App Store listing has been started.

The earlier simulator build is [build 81810d88](https://expo.dev/accounts/theaigirll/projects/ledgerly/builds/81810d88-342a-46ca-9b6a-0bbb33e22d36). The updated simulator build is [build 92815c5c](https://expo.dev/accounts/theaigirll/projects/ledgerly/builds/92815c5c-d267-4658-bd3a-42ae43573de0). Neither simulator build is an iPhone installation link.

The local Swift module is `modules/ledgerly-ocr`. It requires a custom Expo build; it cannot run inside Expo Go. The earlier build was installed and launched in an iPhone 17 Pro simulator. The updated build compiled and installed in the simulator, but that simulator failed iOS data migration during boot, so the updated screens and physical iPhone layout still require device testing.

## Known scope

- Ask uses deterministic rules for spending, income, refunds, transfers, project budgets, relative month phrases, and ISO date ranges. It shows the contributing confirmed transactions.
- Net worth uses the latest snapshot on or before the selected date for each account. A replacement brokerage total does not add to an earlier total. Before any snapshot, the chart reports no data.
- The chart shows its start, midpoint, and end dates, plus the selected date and balance. Account rows wrap descriptions and keep amounts inside the paper card. Chart series are calculated in date order in one pass over sorted snapshots, then displayed as a step chart.
- Scanned statement rows are a heuristic; complex layouts may need manual corrections. PDF OCR scans at most 10 pages in this build.

## QA result (December 10, 2026)

The [final simulator build](https://expo.dev/accounts/theaigirll/projects/ledgerly/builds/9922c6ba-848b-4130-a6e3-a4b0231e6242) was installed and opened on the Ledgerly QA iPhone simulator. The [Net Worth screenshot](qa/net-worth-final.png) shows the dated chart and fitted account row. Typecheck, lint, iOS bundle export, and 11 core tests passed. A synthetic 10,000-snapshot chart calculation took about 41 ms and allocated about 1.4 MB of extra JavaScript heap on this Mac; this is not an iPhone measurement. The simulator app process was about 204 MB shortly after launch and about 99 MB after nearly four minutes with Net Worth open. Physical iPhone memory and touch-drag performance still need device testing.

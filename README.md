# DemoCue

**CS2 demo review for Windows x64 · 0.51.4 Public Beta · GPL-3.0-only**

Find a moment in a match, hear one player at a time and turn the relevant audio into a clip. DemoCue runs locally in your browser. The official build is free, with no ads, subscription or required account.

[Quick start](#quick-start) · [Build](#build-from-source) · [Svenska](BYGGA.md) · [Changes](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Privacy](PRIVACY.md)

## Quick start

Choose **DemoCue-v0.51.4-Windows-x64-Full.zip** for transcription or **DemoCue-v0.51.4-Windows-x64-Core.zip** for a smaller download. The source archive is for developers. The interface supports English and Swedish.

Extract a Windows ZIP into a new folder. Run **DemoCue.exe** and open [localhost:47831](http://localhost:47831/) if needed. Keep the console open while reviewing. Close it to quit.

| Package | Features |
| --- | --- |
| Core | Library, recorded voice playback, analytics, highlights, 2D and 3D replay, clips and reports |
| Full | Core plus offline Whisper Base transcription and phrase search on the CPU |

1. Select **Add demo** and choose a .dem, .dem.zst, .dem.bz2 or .dem.gz file.
2. Open **Review & report** and choose a player. Voice availability depends on the recording. Keep the Full package's speech folder beside the EXE for transcription.
3. Listen to the original audio before quoting a transcript. Words and timing can be wrong. Recorded paths approximate the map. Reports and outcomes are recorded manually.

## Open in CS2

Choose Open in CS2 at the top of a match on Windows. DemoCue checks your demo folders for the original file and verifies its contents against the import. If asked, locate the exact file you imported, including its original compression. Steam receives a launch request for CS2 and the demo. When CS2 is already open or the launch does not start playback, choose Copy playdemo and paste it into the developer console. Use the separate tick button once playback starts. Only open demos from trusted sources.

## Where to start

| Goal | Open |
| --- | --- |
| Find a particular round | Replay → round selector |
| Review one player or a team | Review & report → Voice review (Full) |
| Track performance across matches | Library → Player Profiles |
| Compare opening positions | Library → Player Study |
| Jump to a view | Quick actions (Ctrl+K) |

![Review one player's voice track and jump to a round in Mirage](docs/review.png)

## Public beta feedback

Select Help → Get started to import a first demo. Open Help from any match or find it with Ctrl+K. Release history summarizes recent changes. Privacy explains local storage and links to Privacy Center. Diagnostics previews the exact JSON file you can save and share manually.

To report an issue, describe which edition you used, what you clicked, what happened and what you expected. **Settings → Feedback** copies a draft for you. Remove identifying details before posting. The optional JSON lists interface availability and whether two speech files were found. A detected interface does not guarantee codec support or successful playback. See [privacy](PRIVACY.md) for what gets stored.

For an upgrade, close the previous console first. Extract the new release into a separate folder. Versions use the same local data directory. Back up that directory before trying a beta with important saved work.

## Smart Demo Library

Click the tag icon next to Open. Select one or more collections, or type a new name and choose a color. Enter tags separated by commas and save. A collection exists while at least one match belongs to it. Each match can have up to 32 collections and 32 tags. Labels protect the match from automatic cleanup. Manual removal deletes its labels and playback position.

Search by name, SteamID64, tag or collection. Combine the collection menu with Filters for import dates, folder, replay length, bookmarks, notes or unfinished replays. Dates use local time. Folder information comes from imports via a configured folder. Direct uploads, older imports and removed folders may show as Other / unknown. To associate a match with a folder, import the same file from that folder. Older matches get a duration when opened if replay data is available.

Continue returns to the saved replay time, paused. Open still uses your default match page. Reaching the end clears the saved position.

## Settings

In Settings → Library → Demo folders, use Add folder and save. DemoCue scans each selected folder directly, skipping subfolders. The library and FACEIT Demo Finder show source paths to distinguish matching filenames. Removing a folder keeps your files and imported matches.

Settings → General controls the default match page, language, remembered players and filters, and recent matches. Overview opens by default. Choose Resume last page for the previous behavior. Hiding recent matches keeps visit times.

Library supports 12, 24, 48 or 96 matches per page and automatic scanning every 15, 30 or 60 seconds. Turn it off to scan manually. Explicit FACEIT folder searches still work. Startup cleanup defaults to off. Custom retention accepts 1–3650 days. Original demos and analyses with stars, bookmarks or notes are kept.

Appearance previews five accent colors, the background grid, compact spacing and reduced animations. Cancel restores the saved appearance.

![General settings](docs/settings.png)

![Appearance settings](docs/appearance.png)

## Match overview

Open a demo to see its score, player summary and playable rounds. Choose a player, jump directly to a round or use shortcuts for replay, voice review, highlights and reports. Analytics is grouped into Performance, Rounds & economy and Utility.

The library shows your three most recently opened matches. The opening page and remembered selections are configurable. Background comparisons do not change the order. The library displays 24 matches per page by default and searches the entire selection.

![Match overview with anonymized test data](docs/overview.png)

## Match Insights

Open Match Analytics → Match Insights. Select a player and side. Compare with the previous 5, 10, 20 or all earlier local imports for this SteamID64, optionally limited to this map. Ordering uses import time. The current demo is excluded from averages and included in personal bests within the selection. Missing or ambiguous data is skipped. HS uses total kills. Other averages use total rounds.

The chart shows damage per round. Lower standard deviation means more even damage. Ranked rounds use damage with kills and fewer deaths as tiebreakers. Select a bar or a ranked round to open replay. Export a local 1200 × 675 PNG with the name hidden by default. No automatic sharing.

![Match Insights with anonymized test data](docs/insights.png)

![Example PNG export](docs/match-card.png)

## Utility Analysis

Open Match Analytics → Utility Analysis. Select a player and side. Filter the timeline by event, utility type or round. Click an event to open replay up to five seconds before it. The summary covers the whole player and side selection.

Reimport the original demo once for older imports. Recorded throws, flash effects and enemy HP damage cover completed live rounds through the decision. Missing events or unidentified players can cause undercounts. Flash hits count repeated effects separately. Unique IDs count distinct known targets. Summed durations may overlap. Inventory at death is an estimate based on a living sample within 0.5 seconds of death.

![Utility timeline with anonymized test data](docs/utility.png)

## Round Intelligence

Open a demo and choose Match Analytics → Round Intelligence. Select a player and side. Choose a round to see its timeline. Select any event to open replay up to five seconds earlier. The lead stops at the live round start.

Filter rounds by trade kills, deaths traded by teammates, estimated team buy or 1v1–1v5 attempts. A trade means eliminating the opponent who killed a teammate within the previous five seconds. One trade can cover multiple deaths. Trade and elimination counts stop at the round decision. ADR uses full round records. Clutches require 5v5 data. Missing team samples appear as Unknown.

![Round timeline and team buys with anonymized test data](docs/round-intelligence.png)

## Player Profiles

Open Library → Player Profiles or use Player profile in a match overview. Search your local imports by name, past alias or SteamID64. Names are grouped by SteamID64. This does not change My profile or contact Steam or FACEIT.

Select a map and the last 5, 10, 20 or all imports. Side filters apply to the totals, graph, maps and history. The CT/T table always shows both sides. Each bar represents one imported demo, ordered by import date rather than play date. Select a bar to highlight that match. Open match goes to the selected player. Player Study opens the same selection for round review.

DemoCue totals completed live rounds, including post-decision events in the round record. ADR is damage per round. KAST counts rounds with a kill, assist, survival or traded death. HS uses kills as its denominator. Opening percentage uses opening duels involving the player. Round win rate measures rounds won. A dash means no denominator. Demos with missing, ambiguous or outdated replay data are skipped. Separate files of the same game may count more than once. Profiles are computed locally on demand.

## Clip Creator 3.0

Save a few views in Replay → Camera. Mark your clip and open Clip Creator 3.0 → Camera cuts. Pick a clip, enter seconds from its start and choose a saved view. Click Set view. Use 0 for the opening shot. Use playhead takes the replay position. Use saved tick fills the offset if the saved view is inside this clip. Add up to 12 cuts per clip. Select a cut to edit it or use × to remove it. Choosing Current view switches back to the camera active when preview or export starts.

Cuts use original demo time before slow motion. Preview and MP4 follow the same timeline. The camera can follow another player without changing the selected voice or subtitles. 3D views require WebGL 2. Add a clip to the queue before changing its start or end. Cuts follow the clip when reordered and last only for this editing session. Saved cameras remain in the match. Separate report and highlight exports do not use manual cuts.

## Replay camera controls

Open Replay → Camera in a 2D or 3D demo. Use Overview to center the map or Follow player to track your selection. In 3D, Top down and Angled change the viewing angle. The arrows pause playback and step by a recorded frame, one tick, 0.1 seconds or one second. A tick may fall between recorded samples. Select 0.25× in the replay speed menu for slow motion.

Name a view and select Save view. Up to 12 views are stored locally per match. A saved view includes the player, camera position, zoom, follow state and tick. Apply view pauses at the current time. Go to tick also jumps to the saved moment. Map assets, audio settings and free flight are not stored in the view. Matches with saved cameras are protected from automatic cleanup. Manually deleting the match also removes its views.

## Position Analysis

Go to Library → Player Profiles, choose a player, then Position Analysis. Select a single map if the player has played several. Filter by side, imports and round phase. Time alive estimates seconds from recorded samples, capping gaps at half a second. Kills show the player's position at the elimination. Deaths show their last recorded location. Events without a recent sample are omitted. Unlike the overview, this view ends at the round decision.

Colors are relative to the busiest 160-unit cell in the current selection. Percentages use the total recorded time or located events in that selection. Paths combine all floors and are not exact walls. Nearby place names are estimates and can repeat. Select a colored cell or a numbered entry to open an example in Replay, paused up to five seconds before the sample.

## Player Comparison

Open Library → Player Comparison or choose Compare in Player Study. Pick two different players by name or SteamID64. Filter by a shared map, side and number of recent imports per player. Select a name in the statistics table to review that player’s rounds in Player Study.

Heatmaps compare shares of recorded time alive on one scale. Choose opening routes for 5, 10 or 20 seconds or inspect recorded death locations. Grey areas combine recorded movement across floors. Positions are approximate. Trends follow import order, which can differ from match order. Dashes indicate missing or undefined values. Opening duels count the first enemy elimination per round. All comparisons run locally.

![Comparison on Mirage with anonymized test data](docs/comparison.png)

## Player Study

Open Library → Player Study and choose a player by name or SteamID64. The latest demos are ordered by import date. Pick one map and a side to compare the first 5, 10 or 20 seconds of each round. Dots mark the last recorded position in that interval. Grey areas combine recorded movement across floors and only approximate the map.

Choose a round or Watch selection to follow the player in replay. Use the replay controls to repeat a moment or move between rounds. First duel refers to the first recorded elimination involving that player. Everything runs locally and your profile stays unchanged.

![Player Study showing opening routes on Mirage](docs/player-study.png)

## Quick report in Full

Choose **Review voices**, start a scan and click **Quick report** beside a match. Listen to the recording. Compare the second pass if needed, edit the quotes and confirm the wording. **Add & preview** updates your local draft and opens the clip preview. Check any surrounding speech before exporting. You can dismiss a false match without editing the transcript.

[Quick report screenshot in Swedish](docs/quick-review-sv.png) · For feedback use **Settings → Feedback** to copy a message you can share manually.

## From review to report

Save a draft locally, add timestamps and follow up on outcomes yourself. With an exported report clip you can attach a video link and check the suggested time offsets. Nothing is submitted automatically.

![Reports with fictional names and manually entered outcomes](docs/reports.png)

## Build from source

**[Full source and offline instructions](FULL-SOURCE.md)** · The C++ worker, Go dependencies and readable frontend libraries are included. Run **build-from-source.cmd** to compile both DemoCue and Whisper on Windows. Run **build-full.cmd** for the same features with the prebuilt Whisper engine.


Install [Go](https://go.dev/dl/) 1.26.5 or later and open a fresh terminal. Double-click **build.cmd** for Core or **build-full.cmd** for Full. Extract the resulting ZIP under **dist**. Go dependencies are vendored. Unless cached, Full downloads the [whisper.cpp v1.8.2 Windows archive](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.8.2) and the [multilingual Base model](https://huggingface.co/ggerganov/whisper.cpp/blob/main/ggml-base.bin). Their SHA-256 digests are checked before packaging.

From Linux, macOS or Windows with Go installed, run either command from src to target Windows x64.

```sh
go run ./cmd/build
go run ./cmd/build -speech
```

For just the executable on Windows x64, run this inside src.

```powershell
go build -mod=vendor -buildvcs=false -trimpath -ldflags="-s -w" -o ..\DemoCue.exe .
```

HTML, JavaScript and CSS are embedded at compile time. No npm install is needed. The repository includes prebuilt Three.js r170, the bundled Source 2 reader and a Windows icon resource (icon_windows_amd64.syso). Only the quick Full build uses the upstream precompiled Whisper runtime. See [dependency notices](LICENSES.txt) and [speech checksums](Speech-SHA256.txt).

## Local data

The server listens on loopback. Keep it private. Imported data and reports can contain voices, player IDs, chat and private notes under `%LOCALAPPDATA%\PenguinDemoStudio`. Deleting a demo leaves saved reports intact. Delete those under Reports or clear app data in Privacy Center. Manage original demos and exported files separately. External links open third-party sites. No FACEIT key, scraping or automatic report submission is required.

## Development

See [testing](CONTRIBUTING.md) and [security](SECURITY.md). GitHub Actions tests and packages Core on push and pull request. Version tags starting with v also build Full. A manual run can opt into Full. The workflow uploads build artifacts only.

## Licensing

DemoCue is distributed under the [GNU General Public License version 3 only](LICENSE) (SPDX `GPL-3.0-only`), without warranty. Bundled third-party components retain their [respective notices](LICENSES.txt). See also the [Three.js](src/THREE-LICENSE.txt), [Whisper](speech/LICENSE-Whisper.txt) and [whisper.cpp](speech/LICENSE-whisper-cpp.txt) licenses.

DemoCue is an independent community project. It is not affiliated with Valve or FACEIT.

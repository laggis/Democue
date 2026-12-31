# Changelog

## 1.0.0 · Official Release

- First stable release for Windows x64. Review recorded voice, match chat and possible AFK events together, then verify the context before creating a report.
- A one-time welcome for returning users and an updated first-run guide in English and Swedish.
- Cleaner Windows archives. Extract the package and launch DemoCue.exe. Full Update users keep their existing speech folder. All application notices are grouped in Licenses.
- The update checker now compares installed version 1.0.0 with future stable releases.

### Steam Workshop description

**DemoCue 1.0 · CS2 demo review for Windows x64**

Want to hear one teammate without replaying the entire match? Open a CS2 demo, select a player and jump straight to the round you want. Save a match for later, bookmark a moment or export an MP4 clip.

- Listen to individual recorded voices and search match chat.
- Review possible AFK events, player movement, heatmaps and highlights.
- Check flagged moments in context and prepare a report with quotes and timestamps.
- Use optional local Whisper transcription with CPU or Vulkan and optional multilingual text analysis.

DemoCue is free and open source. No account is required. Voice availability depends on the demo. Check the original recording before reporting. Reports are submitted manually.

Downloads and source code: https://github.com/laggis/Democue

## 0.99.0 · Release Candidate

- Help → Diagnostics checks local model availability and browser codec support on demand. The JSON export still contains only the previewed fields.
- The update checker distinguishes standalone Full, Full Update and Core packages.
- Added release consistency checks and upgrade tests.

## 0.98.0 · Performance & Memory Optimization

- Keep an idle local Toxicity worker for up to two minutes between analyses. Drop pending work on match changes and unload on model changes.
- Group identical chat and transcript texts per match and update only the corresponding rows when scores arrive.
- Show separate Whisper and Toxicity timings on the dashboard.

## 0.97.0 · Smart AI Review Dashboard

Review voice matches, chat and possible AFK by priority and player in Overview. Local AI can surface additional chat for manual review. Reviewed marks are saved with the match, including marks for matching voice results after rescanning.

## 0.96.3 · Chat playback

Chat actions now offer CS2 −5 s first and Exact second. Reports retain the original tick. New imports identify all and team channels and use recorded round starts for chat. Reimport the same original file to refresh older chat metadata. CS2 hides team chat in demo playback.

## 0.96.2 · AI Integration Polish

Voice review shows separate Whisper and text model choices, installation status and a shortcut to manage files. Changes to AI context are saved immediately for both voice matches and chat.

## 0.96.1 · Matchroom Shortcut

Open FACEIT Matchroom beside Open in CS2. The shortcut appears only for recognized FACEIT demo filenames and opens a new tab on click.

## 0.96.0 · Smart AI Context Detection

Optional local text classification for chat and voice matches. Standard remains the default. Separate load and analysis timings appear in Voice & AI. All original matches are preserved.

## 0.95.0 · AI Model Manager

Settings > Voice & AI lets you download, verify and remove optional models. Downloads contact Hugging Face only on request. Existing speech files stay in place during updates. Voice analysis requires the Full speech worker. Restart after changing models to refresh existing sessions. Horizon Labs text models are downloads only for future use and do not change detection.

## 0.94.1 · Favorites first

Newly starred matches move to the top of the filtered library, including from later pages. Removing the star restores the selected sort order.

## 0.94.0 · Smart Update Checker

Optional startup checks, manual checks, plain-text release notes, Windows download links and a saved skipped version.

## 0.93.0 · Player Behaviour Dashboard

Per-player round filters, model comparison status, AFK totals and manual selection of reviewed evidence in Overview.

## 0.92.0 · Smart Match Summary

Overview shows filtered voice matches, flagged messages and possible AFK periods. Jump to the original event and track session progress.

## 0.91.1 · Compact library actions

The library clock saves a match for later. All five controls share one row.

## 0.91.0 · Review Later

Save local references and notes for FACEIT rooms, demo files and library matches. Open manually when ready.

## 0.90.0 · Smart Chat Detection

Local phrase glosses, masked terms and sender counts. Multiple labels still count as one flagged message. Quotes use original chat only.

## 0.89.0 · Match Chat Review

Local message checks, category labels, highlights and a flagged-only filter. Search and manual quotes keep the original message.

## 0.88.0 · Advanced Toxicity Detection

Expanded Russian and Ukrainian vocabulary. Balanced adds contextual review hints for mixed speech and possible taunts. These hints do not enable quick reporting.

## 0.87.0 · Smart AFK Detection

AFK Review adds round-start movement analysis, per-player timelines, replay navigation and reviewed evidence. Import a demo again to update older movement data.

## 0.86.0 · Smart Performance Optimizer

Compare repeated CPU and Vulkan trials against the active settings. Require matching words and a 5% improvement on a fresh comparison. Preload at most one upcoming voice. Low memory mode limits the pass cache and disables preloading.

## 0.85.0 · Smart Performance Analyzer

Local scan summary with sampled GPU average and peak, peak VRAM, first and repeated audio, effective throughput and a breakdown of elapsed time.

## 0.84.0 · Smart GPU Performance Monitor

Optional live GPU load and dedicated memory, actual execution engine, audio throughput and adaptive estimates for scanning and Medium verification.

## 0.83.0 · Smart False Positive Reduction

Narrower callout and idiom matches, quotation cues in eight languages, repeated speech warnings, optional review filter and explanations.

## 0.82.0 · Advanced Voice Accuracy

More phrase variants, local context and quotation cues, CS2 callout filtering, language-switch clues and uncertainty-first Medium checks.

## 0.81.0 · Smart Hardware Optimization

Local calibration on first scan, Windows CPU and memory details, model advice, automatic engine and thread selection, reset and manual retesting.

## 0.80.0 · Performance & Stability

Stream compression for large imports. Reuse decoded audio during consecutive Medium checks and index selected segments directly. Improve cancellation, cleanup and export resource handling.

## 0.79.0 · Smart Report Export

Player reports with General and FACEIT templates, MP4 timestamps, optional YouTube links and a configurable character warning.

## 0.78.0 · Smart Evidence Clips

Preview and export one subtitled replay MP4 for a player directly from the incident selection. Five seconds of context on each side, merged where overlapping.

## 0.77.0 · Smart Evidence Builder

Select reviewed voice incidents per player, preview and edit an English report with round numbers, approximate ticks and quotes, then copy locally. Existing drafts stay separate.

## 0.76.0 · Smart Review Queue

Review filtered incidents in sequence with automatic playback, optional model agreement priority, progress, keyboard shortcuts and undo.

## 0.75.0 · Smart Incident Timeline

Play incident markers by round, filter existing results by player and round, and track review progress without retranscribing.

## 0.74.0 · Smart Incident Grouping

Group same-player hits in a single round within ten seconds of the first hit. Play the original voice track together, inspect each match or review eligible quotes in a shared draft.

## 0.73.0 · UI Polish & Accessibility

Optional larger text and stronger contrast, clearer focus, keyboard navigation to content and labeled library and voice actions. System reduced motion applies automatically.

## 0.72.0 · First-time User Guide

Optional English and Swedish walkthrough for new local profiles. Reopen from Help to review demo folders, local Whisper files, playback and report drafts.

## 0.71.0 · Simplified Settings

Six bilingual categories, local model availability, voice and processor defaults for newly opened matches, and grouped appearance, shortcut and feature controls.

## 0.70.0 · Main Navigation Redesign

Grouped match navigation, direct access to Clip Creator and report drafts, and a compact main menu during matches. Ctrl K searches both menus.

## 0.69.0 · Voice Review Redesign

Simplified setup with three presets, collapsible advanced settings and player results, plus a More menu for each match. Report still opens a local draft only for eligible matches.

## 0.68.0 · Smart Voice Verification

Optional local Medium checks for Small matches, including language retries. Expand the comparison to read the Medium result. Matching text alone does not verify intent or audio accuracy.

## 0.67.1 · Language Recovery Polish

Recovered matches show the initial language estimate and retry language for each recording. Expand the first transcription to compare. Listen to the audio to verify the result.

## 0.67.0 · Voice Review UI Overhaul

Compact player ranking, optional zero-match filter, expandable language profiles and scan metrics. Match strength and language retries have distinct labels. Detection is unchanged.

## 0.66.0 · Intelligent Language Profiling

Duration-weighted profiles, same-round phrase clues and per-player retry language choices in Fast auto mode. The summary shows the three most frequent languages, expandable details and retry targets. Aligned the recovery checkbox.

## 0.65.0 · Smart Language Recovery

Fast with automatic language detection now shows per-player language counts. A bounded second pass checks uncertain recordings using the leading supported language for each player. Review-only matches are labeled separately and leave the primary transcript intact.

## 0.64.0 · Adaptive Phrase Recognition

Balanced and Aggressive can match a short hesitation, split words and phrases across up to three nearby lines from one recording. The review shows skipped words. An ambiguous Albanian pattern has its own listening hint without a dictionary gloss or quick report. Strict and the speech workers are unchanged.

## 0.63.0 · Multilingual Intelligence

Balanced and Aggressive check additional whole phrases in eight languages, including regional slang, split spellings and selected Cyrillic/Latin combinations. Review shows matched phrase languages and English dictionary hints separately from voice translation. Ambiguous callout filtering is local to the word. Strict, custom terms and the recognition engine are unchanged.

## 0.62.0 · Smart Phonetic Detection

Balanced and Aggressive recognize additional Albanian verb and family noun combinations, including split words and limited spelling errors. Ambiguous map calls stay behind the optional callout filter. Supported phrases found only in Verify transcript are labeled separately. Strict and the persistent engine are unchanged.

## 0.61.0 · Persistent Voice Engine

Windows Full reuses one local Whisper process and model per scan. Each recording gets a separate decode with no prior text prompt. Completion and cancellation release the worker. Benchmark reports first-pass and warm timings separately for each available processor. Match sensitivity is unchanged.

## 0.60.0 · Voice Performance Optimization

Windows Full adds optional local Vulkan acceleration with CPU fallback. Voice review includes a per-clip benchmark, CPU thread selection and support for separately downloaded multilingual Medium and Large v3 models.

## 0.59.1 · Translation fixes

Translation progress stays inside Review. Repetitive translations are withheld. Selected Albanian family insults have an approximate English dictionary gloss distinct from audio translation. Check the recording when these interpretations disagree.

## 0.59.0 · Voice Translation

English translations are available on demand in Voice review and Voice transcript. Repetitive results are collapsed. Translations are temporary and separate from captions, detection and reports.

## 0.58.0 · Voice Recognition 2.0

Maximum Accuracy adds optional language passes, automatic retries, high-pass filtering, bounded gain and pause-aware transcription. Different readings are available for listening separately from possible abuse.

## 0.57.0 · Context-Aware Detection

Voice review highlights matching words and shows the dictionary and rule. Aggressive hides ambiguous Car calls and cross-language accent variants by default. A checkbox restores them. Flag false positives locally and undo under Show dismissed.

## 0.56.0 · Expanded Language Detection

Expanded phrase lists for all eight languages. Match sensitivity replaces Broader matching. Balanced is the default. Aggressive adds general profanity as a separate category. Changing sensitivity filters loaded transcripts locally.

## 0.55.0 · Adaptive Voice Detection

Expanded phrase lists for eight languages. Broader matching handles contextual Albanian variants, split words and small spelling errors. Voice review labels text match strength and rechecks loaded transcripts when filters change.

## 0.54.0 · Voice Recognition Accuracy

Voice transcript shows alternate readings for overlapping speech. Standalone silence and music labels are filtered. Repeated words may trigger one shorter retry within the same recording. Broader matching recognizes more Albanian spelling variants. Review scans reuse recent language passes in memory.

## 0.53.0 · Smart Multilingual Detection

Voice review offers Fast, Balanced and Deep Scan. Compare alternate languages on the same recorded segment. Exact phrases, broader variants and matching wording across passes are labeled separately. Optional Whisper Small is verified locally. See README for setup and limitations.

## 0.52.1 · Whisper diagnostics

Voice review checks the local package before processing audio. Check Whisper identifies missing, inaccessible or mismatched files. Extract the entire Full ZIP into a new folder and keep speech next to DemoCue.exe.

## 0.52.0 · Multilingual voice review

Local phrase checks cover English, Swedish, Albanian, Russian, Polish, Turkish, German and Romanian. Choose a language to rescan missed speech. Changing language may replace transcript edits after confirmation. Broader matching includes spelling variants and may produce false positives. Phrase hints are separate from captions and reports. Listen before reporting.

## 0.51.4 · Voice review timing

The estimate covers the entire selection. It excludes the first Whisper run, limits the impact of isolated slow segments, accounts for silent segments and rounds the displayed duration.

## 0.51.3 · Voice timeline readability

Round numbers and short pointers replace full-height lines. The active segment is underlined. Adjacent segments in another round use bold text.

## 0.51.2 · Voice timeline

Amber markers show round changes in compressed audio. Hover to preview the segment start, or choose an adjacent segment to pause at its recorded tick. The active segment is highlighted.

## 0.51.1 · Voice waveform recovery

Voice playback and waveform decoding now work even if an older replay module lacks the voice tick controls. This update includes the complete voice tick controls for upgrades from 0.50.2.

## 0.51.0 · Open in CS2

Choose Open in CS2 at the top of a match on Windows. DemoCue checks your demo folders for the original file and verifies its contents against the import. If asked, locate the exact file you imported, including its original compression. Steam receives a launch request for CS2 and the demo. When CS2 is already open or the launch does not start playback, choose Copy playdemo and paste it into the developer console. Use the separate tick button once playback starts. Only open demos from trusted sources.

## 0.50.3 · Voice tick copying

In the voice player, CS2 now copies the displayed segment start by default. Choose Playhead or Selection start for an estimated tick within the audio. The button shows its target and confirms the command after copying. The separate −5 s button subtracts five seconds from that target. Replay and report actions still use the playhead. Switching players resets the CS2 target to Segment start. The player compensates for microsecond rounding near segment boundaries.

## 0.50.2 · Team roster

Review & report groups players by team. Team 1 started as CT and Team 2 started as T when the opening round is available. Otherwise, labels use match statistics. Set your SteamID64 in Settings → Library to put your team first. Search shows matching players and counts within each group. Players without reliable team information appear separately.

## 0.50.1 · Voice review

Voice review now starts with Broader matching enabled. Turn it off to compare results without running Whisper again. The filter recognizes more English and Swedish insults and can flag a phrase across two lines of one recording up to 0.65 seconds apart. Check the original audio. Split hits show the next line separately and require manual review. Whisper may still miss or mishear words. Progress counts uncached segments. The approximate time appears after three timed transcription requests and updates during the scan.

## 0.50.0 · Public Beta

Select Help → Get started to import a first demo. Open Help from any match or find it with Ctrl+K. Release history summarizes recent changes. Privacy explains local storage and links to Privacy Center. Diagnostics previews the exact JSON file you can save and share manually.

## 0.49.0 · Bug fixes, stability and performance

Faster repeated library searches and waveform playback. Switching players or leaving a demo cancels pending waveform downloads. Automatic folder checks skip a busy scan. In manual mode, Scan for demos remains available after each check. Downloads no longer shows the library’s player tools.

## 0.48.0 · UI & User Experience Overhaul

Open Quick actions or press Ctrl+K to search available views and tools. Use the arrow keys to navigate, Enter to open and Esc to dismiss. With a demo open, search for Replay or Voice to jump to review tools. In the library, Player Profiles, Player Study and Player Comparison now have a separate row above the filters. Small screens use grouped navigation buttons.

## 0.47.0 · Clip Creator 3.0

Clip Creator 3.0 can use a 1–60 second range from Replay → Camera. Choose Use replay range to copy the selection. Queued clips stay intact. Under Camera cuts, enter a time in seconds and click Use A or Use B to copy a temporary view. Changing A or B later leaves the cut unchanged.

TikTok uses a 1080 × 1920 full frame with extra text margins. Framing guides are approximate and appear only during preview. Discord starts at 720p30 with a 10 MB target. Adjust Target MB or leave it blank. This adjusts the video bitrate for manual clips only. Final size can vary. Check the actual size after export. Sharing is manual.

## 0.46.0 · Replay & Camera Improvements

Replay → Camera now has two temporary views. Set A, change the camera, then set B. Choose A or B to restore the view and selected player at the current tick. Last 5 s and Last 10 s immediately replay the preceding interval. For a custom range, set the start and end, optionally enable Loop, then press Replay range. Seek outside the range or click the time badge to exit range playback. Clear removes the marks. Temporary views and marks reset when the demo closes. Use Save view for permanent bookmarks.

## 0.45.0 · Advanced Pro Player Study

Player Study → Opening positions groups rounds by map, side and approximate location 5, 10 or 20 seconds after freeze time. Frequency uses all filtered rounds with a live sample no more than half a second old. Select a row and choose Watch selection. The lead time controls where replay starts. First duel won and First duel lost are also available as separate filters. They refer to the first recorded elimination involving this player before the round decision, regardless of location. Rounds without a duel are excluded from the duel ratio.

## 0.44.0 · Player Performance Trends

Open Player Profiles → Trends and select a metric. The cards summarize the filtered matches. Changes compare equal groups of older and newer imports. With an odd number of matches, the middle one stays in the chart and totals only. The dashed line combines each match with its two predecessors using pooled counts. Select a match with the mouse or arrow keys and choose Open match. Map ranking follows the chosen metric. The CT/T table always compares both sides. Import order may differ from play order.

## 0.43.0 · Advanced Voice Review

Advanced Voice Review lets you pick multiple players, a team or all voices. Set your SteamID64 in Settings to identify your team and exclude yourself. CT and T follow the opening roster across side changes. If round one is unavailable, the menu labels the Match stats fallback. Check the names before starting.

Round limits include both endpoints and use the round number recorded on each voice segment. Only missing segments are scanned. Existing transcripts are reused. Clear a transcript before changing its language. A manual clip transcript is protected and must be cleared before scanning the full track. Remaining time is estimated after the first segment. Reviewed checkboxes and results are local to the open demo session. Check the audio before reporting.

## 0.42.1 · Team voice review

In Voice review, choose the CT or T team from Match stats. Check the names before starting. The same players are reviewed throughout the match, including after side switches. Only players with recorded speech are counted. Unassigned voices remain available individually and under All voices.


## 0.42.0 · Performance & Storage Optimization

New analyses of 32 KiB or more are compressed when this saves space. Settings → Privacy Center lets you compress older analyses after confirmation. Earlier versions cannot open compressed matches. Original demos, audio and notes stay unchanged. Saved matches stream directly to the browser. Background scans preserve unchanged download rows.


## 0.41.0 · Clip Creator 2.0

- Switch between saved 2D and 3D cameras in manual clips. Preview and MP4 use the same cuts. Voice and subtitle selection stay independent.

## 0.40.0 · Replay camera controls

- Save local 2D and 3D camera views. Restore the view at the current time or jump to its tick.
- Step through recorded frames, ticks or timed intervals. Added quarter speed, 3D angles and cleanup protection for camera bookmarks.

## 0.39.0 · Position Analysis

- Explore time alive, kills and deaths across local demos in Player Profiles. Filter by side and round phase. Select a map cell to review a replay example.

## 0.38.0 · Player Profiles

- Group aliases by SteamID64 and review local performance across imported demos. Filter by map, side and import range.
- Explore per-match trends, CT/T and map summaries. Jump to match analytics or Player Study.

## 0.37.0 · Smart Demo Library

- Organize matches with colored collections and tags. Labeled matches are protected from automatic cleanup.
- Filter by import date, source folder, replay duration and saved content. Resume a replay from the library.

## 0.36.0 · Multiple demo folders

In Settings → Library → Demo folders, use Add folder and save. DemoCue scans each selected folder directly, skipping subfolders. The library and FACEIT Demo Finder show source paths to distinguish matching filenames. Removing a folder keeps your files and imported matches.

## 0.35.0 · Settings

- Choose an opening page, language, remembered selections and recent matches. Overview is now the default.
- Set library page size, folder scan interval and retention. Preview appearance options before saving.

## 0.34.0 · Match overview

- Review player stats, open a round or jump to a match tool from Overview. Group analytics by subject.
- Resume the last match view and main filters locally. Show three recent visits.
- Limit library rendering to 24 matches per page and use smaller thumbnails.

## 0.33.0 · Match Insights

- Compare performance with earlier local imports by player, map and side. Review personal bests, damage consistency and ranked rounds.
- Export a local match card as PNG. Player name is optional.

## 0.32.0 · Utility Analysis

- Review utility events, flash effects, enemy damage and estimated unused items in Match Analytics.
- Replay format 7 records utility events. Reimport older demos to enable this tab.

## 0.31.0 · Round Intelligence

- Review round outcomes and jump from a timeline event to replay with up to five seconds of context.
- Filter rounds by trade direction, estimated team buy or clutch size in Match Analytics.

## 0.30.0 · Player Comparison

- Compare two players across local imports by map and side. View heatmaps, opening routes, death locations and performance per demo.
- Open Player Study directly from either column.

## 0.29.0 · Player Study

- Compare one player across local demos with map, side, outcome and event filters.
- Review opening routes, first duels, multi-kills and clutch attempts. Follow the player across demos and repeat the selected interval.

## 0.28.0 · Quick report

- Review voice hits with nearby speech from the same player and round. Pick 3, 5, 10 or 15 seconds of context. Audio playback compresses pauses. The video margin applies to all draft markers and may include other speech from this player.
- Compare a second Whisper pass, correct quotes locally and confirm your selection before preparing the draft. Rechecking uses the same model and does not establish accuracy.
- Skip all-zero PCM segments before invoking Whisper. Delay filtering briefly while typing.
- Copy user-written feedback from Settings. Nothing is sent to a server. Closing Settings clears the feedback field.
- Includes the x64 NMake build correction for the optional native C++ build.

## 0.27.0 · Public Beta

- Added the GPL-3.0-only project license and an offline license link in the desktop header.
- Added explicit browser restrictions on framing, content type detection, embedded objects, form submissions and outbound connections.
- Included privacy guidance, release checks, a roadmap and issue templates.
- Added checksum generation and package content checks to Windows CI.
- Kept the existing local library format. Close previous versions before starting this build. Extract into a fresh folder.

### Beta limitations

Demos can omit voice. Speech recognition can mishear players and timing can drift. Recorded paths estimate the layout. 3D performance and MP4 encoding depend on the browser and hardware. Report outcomes are entered by the user. DemoCue does not verify sanctions.

## 0.26.0 · Report history

Saved local reports, manual status changes, notes and dashboard totals. See the [English](docs/README-EN.txt) or [Swedish](docs/LAS-MIG.txt) history for previous versions.

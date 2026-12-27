# Changelog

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

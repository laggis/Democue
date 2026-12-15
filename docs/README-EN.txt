DemoCue 0.27.0 Public Beta | Windows x64 | GPL-3.0-only
Click the version in the header to read the license. See START.txt for Core and Full.

DemoCue 0.26.0 | Windows x64

REPORT HISTORY • 0.26.0
Close older versions, extract the full archive, launch DemoCue.exe
and refresh http://localhost:47831/ on this computer.

Open a demo, select a player and check the draft and evidence in Report
Creator. Save report stores a local copy. Nothing is submitted.
Identical copies are stored once. Changed text creates a separate entry.
Reports → Details shows the text, markers and optional YouTube links.
Set a manual status and private notes. Choose Banned to enter days.
Click Save changes. Dashboard totals cover all local reports, regardless
of profile. Outcomes are self-reported and never verified with FACEIT.

Reports are stored as plain text in %LOCALAPPDATA%\PenguinDemoStudio\reports.json
with name, player ID, match key, map, report, context, evidence markers,
optional video ID, date, status, duration and notes. No media is copied.
Deleting the demo keeps the report. Use Delete report in Details to remove
an entry. Erase all app data in Privacy Center also removes this history.

PERFORMANCE AND STABILITY • 0.25.0
Based on 0.23.0. No FACEIT API key or online watchlist.
Close older versions, extract the full archive into a new directory,
run DemoCue.exe and refresh http://localhost:47831/ on this computer.
If you tested 0.24.0, an unused watchlist.json may remain under
%LOCALAPPDATA%\PenguinDemoStudio. This version does not read it.

Percentages track input bytes for each stage. Duplicate verification
and analysis have separate progress. Processing may continue after
the last byte. Cancel import is available until saving starts.
Stop queue also requests cancellation of the current import.
Already saved matches are kept. Limits are 2 GiB input, 4 GiB expanded.
Matching names or known file sizes trigger SHA-256 verification.
Older records may lack original size. Different compression formats
can produce distinct entries. Startup cleanup targets known temporary
app files older than 24 hours. Original demos and exports are untouched.
On Windows the speech model may stay open for reading after first use.
Exit DemoCue before replacing or removing the speech package.

PLAYERS AND REVIEW • 0.23.0
The sidebar remembers its collapsed state. Filter by name or SteamID64.
Press Enter for a single result. Enter your SteamID64 in Settings
to mark yourself with YOU.
Click the initials to choose a local photo (PNG, JPEG or WebP up to
5 MB). Click again to remove. Photos last only for the open match.
Match note uses the same local text as the FACEIT tab, up to 500
characters. Click Save note. Save an empty note to delete it.
After review, orange bands show possible hits for the player and
active filter. Next match plays one hit at a time. Always verify
the original audio and context. Text and timing can be wrong.

Review & report opens first. Choose Match Analytics, Highlights, Replay or Match stats in the left menu. Each player’s draft remains available while the match is open.

VOICE ACCURACY • 0.21.2
Each speech segment is transcribed separately. Many short segments
may take longer. Open your match and rescan the selected player.
Listen stays within the segment. ±5 s adds nearby speech from that
player in the same round with gaps shortened. Timing is approximate.
Verify transcript runs the same model on a short excerpt with different
settings and keeps the original text. Even matching results may be
wrong. Always listen before reporting.
Dismiss temporarily hides one match in Voice review. Use Show dismissed
and Restore to bring it back. Check existing drafts separately.

Start DemoCue.exe and open http://localhost:47831/ on this computer.
You can bookmark this address. If the port is busy, close the other
copy of DemoCue or check which app uses port 47831. Refresh existing
tabs after restarting the app.

VOICE REVIEW • 0.21.1
Opening a demo never starts voice review automatically. The checkbox
has been removed. Choose Import & choose voice in Downloads or open
any match normally and click Review voices beside the match name.
Select one recorded player or All voices. Choose a language and
optional search terms. Click Start review or Scan all voices.

The choice controls both the scan queue and the visible results.
Switching to All voices reuses existing transcripts. Each match
opens with no voice selected. Use Cancel to stop a running review.
Collapsing the panel does not cancel it.

PERFORMANCE • 0.21.0
Extract the entire ZIP into its own folder. Close the older version,
start DemoCue.exe and refresh any previous tabs. Use the same Windows
account for access to the existing library.

Selecting a filename already in the library triggers a full SHA-256
check. DemoCue can reuse a current analysis for identical content.
Changed files and old replay versions are parsed again. Renaming a
file can also trigger a new parse. Open a saved match directly from
the library to avoid reading the original file.

The parser now limits queued messages to reduce peak memory. A first
import may take slightly longer. Export reuses the background for a
stationary 2D camera and packages encoded media in smaller chunks.
Long 1080p clips still need more memory than short 720p clips.
Video quality and frame rate settings are unchanged.

CLIP CREATOR • 0.20.0
Open Replay. Set start and end or choose Last 15 s. Select a Clip
Creator preset and preview before exporting.
• YouTube targets 1920 × 1080 at 60 FPS and 18 Mbps.
• Shorts targets 1080 × 1920 at 30 FPS and 12 Mbps.
• Small file targets 1280 × 720 at 30 FPS and 2 Mbps.

Presets change video settings for the current match. Choose voices
in replay audio and check the mix and visible names before sharing.
Full frame fills the output with replay and displays an optional title
for up to four seconds. The roster and match stats are hidden, but
player names may still appear in the replay. Try Close-up for Shorts.
Classic is the default layout. Report exports always use Classic
without a custom title, keeping your resolution, orientation and
quality settings. Direct highlight exports follow the selected layout.

Pre-export file sizes estimate video only. The actual MP4 size appears
after rendering. High quality and 60 FPS require more resources.
Try a shorter clip or Small file if needed. Preview shows framing
and content. Export an MP4 to check compression. No automatic uploads.

3D REPLAY • 0.19.0
Choose Replay → 3D Replay → Close-up to follow a player.
Smooth follow is enabled by default. Turn it off for direct tracking.
Drag to orbit and scroll to zoom. Updated models have new lighting,
soft contact shadows and more visible landings. Motion between
recorded samples is estimated.

Choose Player level from the All floors menu to show a band of
96 height units above and below the selected player's feet.
All floors are visible when the player position is unavailable.
This height filter can hide players and parts of stairs. It does
not identify rooms. Recorded paths remain the default and show
approximate geometry. Select All floors for full context before export.

MATCH ANALYTICS • 0.18.0
Open a match, expand Match Analytics and choose a player and side.
Only completed live rounds count. Rounds includes freeze-end gear,
K/D/A, damage, openings, clutches and replay or CS2 shortcuts.
Player vs Player tracks direct enemy kills through the next round
start. Expand an encounter count to review events with a 5 s lead.
K/D is undefined when deaths are zero.

Economy compares team equipment values including retained items.
Blue bars indicate CT and orange bars indicate T. Win rates follow
the selected player's team. Team totals require all five values in
one sample within 0.6 s of freeze end. Buy types are estimates from
gear and remaining cash. R1 and a side switch at R13 assume pistol
rounds. Dashes indicate missing data. Reimport the original demo
if an older analysis lacks detail.

Whisper runs on the local CPU one track at a time. Cancel stops the
queue and keeps completed transcripts in this tab until match close.

The scanner checks a limited list of Swedish and English phrases.
Add comma-separated terms to search the transcripts immediately.
The language selector controls recognition, not phrase translation.
Check full-track counts and failures. Only recorded voices are
available. Limit per track is 30 minutes.
Existing transcripts including partial ones are reused. Clear an
individual transcript in Voice transcript to process that track again.

Click Listen for audio or Review to open the line in the transcript.
Verify the speaker, wording and context before selecting Evidence.
Recognition can invent words. Matches do not establish abuse and
an empty list can miss it. Reports are never submitted automatically.

CS2 AND INCIDENT TIMELINE • 0.17.0
Open the same demo in CS2. In DemoCue open Replay, then Incident
timeline. Filter by voice, chat or match events. Click a time to
seek five seconds earlier in DemoCue. Click CS2 to copy the exact
tick command or −5 s to copy it with a five-second lead. Paste into
the CS2 console and press Enter. At 64 ticks/s the earlier command
for tick 1337 is demo_gototick 1017.
Highlight commands target the first elimination by that player in
the round or the start of a clutch if there were no eliminations.
Copying does not control CS2 or change in-game audio settings.
Voice timing is approximate and recorded voice must be audible in CS2.

SMART EVIDENCE BUILDER • 0.16.4
1. Select a player and transcribe in Voice transcript. Check Evidence
   beside each line. Filtering the list retains your selection.
2. Replay and correct each line below the list. Times here refer to
   the voice track. Verify the speaker as well as the words.
3. Choose draft only for text. For video, set the padding and opt in
   to captions for reviewed lines. Listen to the surrounding audio
   too. Uncaptioned speech may be audible in the same clip.
4. Select Prepare & preview. Existing markers are included. Limits
   are 30 markers, 6 clips, 180 seconds and 1,000 characters.
   Manually edited drafts need to be updated by hand.
5. Export MP4. If you choose to upload it, use the unedited export.
   Paste the YouTube URL and select Include YouTube time links in
   draft. Check length again. Links can start a few seconds early
   for context. Verify every timestamp before sharing.

Transcripts and timing are approximate. Reviewed text is copied into
the report. Clearing selections leaves existing report entries intact.
No video upload or report submission is automatic.

SUBTITLES • 0.16.3
1. Select a player, open Voice transcript and transcribe. Listen and
   uncheck Subtitle on any lines you want to omit. Edit changes the
   caption (120 characters maximum) without rewriting an existing draft.
2. Enable the player's audio and Subtitles in Report Creator, Highlights
   or Clip Creator. Subtitles default off separately in each view.
   Changing players or replacing the transcript switches them off.
   Only the selected player's voice gets captions, even in a mix.
3. Preview. Only complete lines are shown. Extend the clip for cut lines.
   + Report extends the range for a single segment
   to fit the whole line.
4. Export MP4. Subtitles are burned into the picture. Download SRT saves
   a separate subtitle file with the same timing. For optional subtitles,
   save SRT, disable Subtitles and export the same video again without
   changing the timing, speed or clip order.
5. Check timing, wording and names before sharing. Voice timing is
   approximate. Local export only. No automatic uploads.

LOCAL VOICE TRANSCRIPTION • 0.16.2
Extract the whole ZIP. Keep speech alongside DemoCue.exe. Whisper Base
and whisper.cpp are included. No model download is performed by the app.
To opt out, remove speech and hide Voice transcript in Settings → Features.

1. Choose a player with recorded audio. Expand Voice transcript below
   the segments. Pick the spoken language for short clips. Automatic
   language detection can be wrong.
2. Use the full track or drag on the waveform and choose Waveform selection.
   Click Transcribe voice. One CPU task runs at a time. Maximum 30 minutes. Use shorter selections for long tracks.
   A new run replaces the previous result for that player.
3. Search the transcript and select a time to listen. Times refer to the
   compact voice track, not YouTube. Approximate ticks and rounds refer
   to the beginning of each line.
4. Verify the player, context and words by ear. Speech recognition can
   invent words. + Report lets you correct text before it is added as
   an approximate transcript. No automatic translation. Preview
   and increase the time margin if a sentence gets cut short.
5. Changing player cancels an active job. Results stay in tab memory per
   player. Clear transcript removes the current player's results. Closing
   the match clears all results. Remove any copied text in drafts, on
   the clipboard or in other apps separately. App data reset keeps
   bundled model files.

Whisper needs x64 and the Microsoft Visual C++ x64 runtime. If a DLL is
missing, extract the full ZIP and check the official Microsoft runtime
https://aka.ms/vc14/vc_redist.x64.exe

VIDEO EVIDENCE • 0.16.1
1. Mark incidents in Report Creator. Enter optional descriptions in
   English for each row in Video evidence. No speech transcription.
2. Preview and export MP4 from the report section. Download the file.
   Automatic times come from the latest successful report export.
   Check the audio, chat and times in the finished file.
3. Keep this match open. If sharing, upload the unchanged file yourself
   and paste the YouTube link. Links are generated locally. DemoCue does
   not fetch videos or check access. Verify the recipient can view it.
4. Start links 0, 3, 5 or 10 seconds early. The report keeps the actual
   incident time. Copy one link or all evidence. The separate evidence
   list is independent of the report character limit.
5. For edited or external recordings override times or select + Manual
   time. Use 02:30, 2.30 or 01:02:30. Clear an override to restore its
   automatic time. Changes to markers or export settings may require
   a fresh export. Check the times against the uploaded version.
   Voice timing is approximate.
6. Copy the draft, times and links before closing or switching matches.

HIGHLIGHTS • 0.16.0
1. Open a match with replay data. Expand Highlights above Replay.
   Select a player. My highlights appears when your optional SteamID64
   from Settings → Library matches a player in the replay.
2. Filter rounds by 2K+, 3K+, ace, won clutches, headshots or opening
   kills. HS is the longest run of headshot kills. Only completed live
   rounds are eligible. Kills after the decision are excluded. Won 1v1
   through 1v5 clutches require full 5v5 rosters. Missing data can affect
   detection.
3. Choose 2, 3, 5 or 8 seconds before and after each event. Filters select
   rounds, including the player's other kills in those rounds. Clutches
   also include the start and decision. Overlaps merge and gaps are cut.
   One round can produce several clips. View replay jumps to the first.
4. Tick rounds or use Pick best rounds. The ranking weighs aces, clutch
   size, kills, headshots and opening kills. Up to 6 clips and 180 seconds
   in chronological order. Changing player, padding or filter clears picks.
5. Preview and export MP4 directly at normal speed. Voices default off.
   Selected voice includes only the selected player's recorded voice during
   the clips. Review names and sound before sharing. + Clip Creator adds
   time ranges to the manual queue using its own audio and speed settings.
6. Hide Highlights in Settings → Features. No external service is needed.

REPORT CREATOR • 0.15.0
1. Select the player. Add a voice time or a replay tick, or click + Quote
   in chat. The sender name must match one player. Verify the author.
2. Choose a reason and optionally describe the incident in English. Quotes
   and your input are not translated. The draft is limited to 1,000
   characters. Generate draft rebuilds it after manual changes. Review it.
3. Select an incident to review or × to remove. Up to 30 per player.
4. With replay data and Clip Creator enabled, choose 3, 5, 10 or 15 seconds
   before and after each marker. Chat gets 4 more seconds after. Overlaps
   merge. Up to 6 ranges and 180 seconds total. These separate exports
   use normal speed and leave the Clip Creator queue intact.
5. Check Selected voice. Only this player can be heard, at player volume.
   Audio defaults off without voice markers. Chat in video is opt-in. Only
   quoted messages are shown for up to 4 seconds, up to 3 at once. Long
   quotes may be shortened. Player names may appear. Preview before sharing.
   Voice timing is approximate.
6. Copy the report and optional video link separately. Open the matchroom
   manually when available. No uploads or automatic submissions. Unsaved drafts
   and markers live only in the open match tab. Save or copy before switching
   matches or languages, reloading or closing the tab.

PERSONAL DASHBOARD AND PRIVACY CENTER • 0.14.0
Optionally enter your SteamID64 in Settings → Library.
Dashboard includes your entire library. FACEIT → My profile only uses
recognizable FACEIT filenames. Each imported analysis counts separately.
Filter by map and then choose how many recent imports to include.
The chart shows up to 20 demos in import order, not match date order.
Select a bar or personal best to open that demo. Rates use pooled
totals. Missing metrics show a dash. Partial demos and side changes
can affect estimates.

Settings → Privacy Center shows local storage under
%LOCALAPPDATA%\PenguinDemoStudio. Clearing the profile ID turns off
personal stats. Player IDs remain in existing analyses.
Close other tabs before resetting. Erase all app data requires typing
DELETE and clicking Erase permanently. This includes favorites, voice,
notes, bookmarks and settings. Original demos and exported files stay
in place. This uses ordinary file deletion. Check the folder if warned
about unknown or locked files. The app reloads in English.
No automatic uploads of analyses.

FACEIT • 0.13.0
Match history lists imported demos with recognizable FACEIT filenames.
Dates indicate import time. Search by map, match ID or note. Local notes
protect demos from automatic cleanup. Avoid sensitive information.
Manually deleting an analysis also removes its note.

Player search filters local demos by name or exact SteamID64.
Enter your own 17-digit SteamID64 under Settings → Library for My profile.
Clear the field and save to remove it. Statistics are estimates per demo.
Wins use the final side and score. KAST requires detailed replays.

Import queue accepts up to ten links or match IDs, one per line. Open
each matchroom manually and follow the steps below. Keep the queue open.
Only use demos you have permission to use for personal review.
DemoCue is independent and is not endorsed by FACEIT.

FACEIT DEMO FINDER
1. Open FACEIT. Paste a CS2 matchroom link or match ID and click Find demo.
   No API key is required.
2. Open an existing library entry or leave DemoCue watching the displayed
   folder. You can change the folder in Settings.
3. Click Open matchroom. On FACEIT, manually select Watch Demo if available
   and you have permission to download it. Keep the original filename
   and save it to the folder shown in DemoCue.
4. Leave DemoCue on the FACEIT tab. One match with a stable size and
   modification time is imported automatically. Choose manually when
   several files match. Stop watching or leave this view to cancel.

Matching uses the local filename, not file contents. For renamed files
use Add demo. If import fails, wait for the full download and try again.
The original file is untouched. DemoCue is independent and does not
scrape, sign in to or automate downloads from FACEIT.

SETTINGS • 0.11.0
Open Settings next to the language selector. Save settings applies your
choices on this computer. Cancel discards unsaved changes.

Library
Click Browse or type the absolute path to a local folder. Leave it empty
to use Downloads. Only files directly inside this folder are listed.
The library refreshes every 15 seconds while visible. Import is manual.

Automatic cleanup is off by default. At startup, DemoCue can permanently
remove saved analyses and audio older than 7, 14, 30, 60, 90, 180 or
365 days, measured from first import. Viewing a match does not reset
the clock. The estimate shows matches eligible today. Favorites and
matches with bookmarks are protected. Original demos are never deleted.

Shortcuts
Click a key and press its replacement. Delete clears the assignment.
Space toggles playback and arrows skip five seconds in the expanded
replay or the voice track when collapsed. V jumps to the next voice,
N to the next event, I and O mark clip boundaries and F toggles full
screen. Free camera reserves WASD and Q/E. Text inputs ignore shortcuts.

Video export
Choose a default resolution, frame rate and orientation. You can still
change these per export in Clip Creator.

Features
Show or hide Match Analytics, 3D Replay, CS2 Replay, Clip Creator,
match chat and player reports without affecting saved analyses.

CS2 REPLAY • 0.10.0 BETA
1. Open a match with replay data in DemoCue. Seek to a moment in 2D
   or 3D. Open the same demo in CS2 on this computer.
2. Click CS2 Replay and Choose CS2 window in Chrome or Edge. Select
   Window and choose Counter-Strike 2. Check the window you share.
   DemoCue cannot verify which application you selected.
3. Optionally click Copy tick command and paste it into the console
   in CS2 while the same demo is playing. The tick comes from DemoCue
   and does not update from the game.
4. Control sound, playback and player selection in CS2. Click Stop
   sharing or switch to 2D or 3D to end window capture.

Video stays in the browser. No hosting server is needed. CS2 must
remain running. For a black or frozen picture try borderless mode
and keep the game unminimized. Entire screens and tabs are declined.
This beta does not sync or record the game. Clip Creator remains
available for 2D and 3D. Tested with a simulated window stream in
Linux Chromium. Windows and live CS2 capture are unverified.

MATCH ANALYTICS • 0.9.0
Open Match Analytics above Replay. Select a player and CT, T or both.
Rounds jumps to live play in each round. Compare shows two players.

Overview maps time alive in live play, kill locations from the killer's
perspective, or death locations. Coordinates are sampled from routes.
All floors overlap. Red marks the highest density in the current filter.

The Match Analytics list includes 3K or more, consecutive headshot kills in a round
and won 1v2 to 1v5 clutches. Replay jumps to just before the event.
+ Clip Creator queues a clip and selects that player for replay.
Long segments are limited to the last 60 seconds. Check voice settings
before exporting the entire queue.

Only completed live rounds with a recorded winner count. Superseded
attempts are excluded. Kills and damage after the decision count until
the next round starts. Opening counts the first enemy kill before the
decision. 2K+ counts rounds with multiple kills. HS % uses kills as
the denominator. ADR uses actual HP removed from enemies per round,
excluding overkill. KAST counts rounds with a kill, assist, survival
or a teammate eliminating the killer within five seconds in that round.
Clutches require a full 5v5 roster and a last player standing against
one or more opponents before the decision. Round winner determines
success. Missing participants, bots and incomplete demos can affect results.

Reimport the identical original demo to upgrade older analyses without
losing bookmarks or favorites. Older data uses unique names and shows
dashes for assists, ADR and KAST in Match Analytics.

CLIP CREATOR 2.0 • 0.8.0
1. Open Replay and choose a player, camera and voice mode. Use Selected
   voice for one person's audio. Sound off creates a silent video.
2. Click Set start, seek, then Set end. Last 15 s also works. Each
   clip can be 1–60 seconds long.
3. Click Add clip to queue more from this match. The current valid range
   is automatically included last. Clear selection removes that range.
   Click a time to jump, the left arrow to move earlier or × to remove.
   Up to six clips and 180 seconds including slow motion. Switching
   matches clears the queue.
4. Choose 720p or 1080p, 30 or 60 FPS, landscape or portrait. Players
   shows the roster and HP. Match stats shows the selected player's
   full-match K/D/A and HS percentage. Killfeed shows kills in the clip.
5. Voice mix sets individual volumes for preview and export. The player,
   audio mode and camera settings apply to all clips. Headshot 0.5×
   slows down the half second before and 0.75 seconds after each headshot
   within the selection. Voices also slow down and drop in pitch. Leave
   this off for reports where original playback speed matters.
6. Click Preview and Play. Close the preview, click Export MP4, then
   Download MP4. All processing is local. Check names and voices before
   sharing. Voice timing is approximate.

Use Chrome or Edge with WebCodecs and H.264. Keep the tab in front.
If necessary, try shorter clips or 720p at 30 FPS. Audio is mono AAC
or Opus depending on the browser. No audible segments means no track.
Tested with generated tones and Opus in Linux Chromium. Windows and AAC
have not been tested. The Windows executable is unsigned.

Each match starts with Recorded paths. Select Local map to search for
the map or Choose map to open a file. Switching between 2D and 3D in
the same match preserves your choice.

MAP FIX • 0.7.3.1
All floors is now the initial view. Use Cut above player to see indoors.
If parts disappear, switch back to All floors.

PHYS shows simplified collision surfaces. Invisible barriers may appear
and decorative objects can be missing. MODEL shows visual geometry.
DemoCue tries PHYS first and compares MODEL when floor support is low.
Floor match estimates how often a sampled replay position has a nearby
surface at foot height. It does not measure wall accuracy. Below 55%
with at least 25 samples, Recorded paths is selected. Choose Local map
to inspect the result manually.

LOCAL 3D MAPS • 0.7.3 BETA
Open a saved match and choose 3D Replay. No demo reimport is required
for maps. DemoCue first looks in the maps folder beside DemoCue.exe
and then in local Steam libraries under
steamapps\common\Counter-Strike Global Offensive\game\csgo\maps

If needed, click Choose map and select the corresponding file, such as
de_mirage.vpk for Mirage. A triangulated OBJ in the game's coordinate
system and units with Z up also works. Use trusted files only. Manual
selections apply to the open match. Game maps are not included.

• All floors shows the loaded model including roofs.
• Cut above player hides surfaces more than 98 units above the selected
  player's feet. Without a position, it uses an estimated central height.
• Height slice shows 100 units below to 98 units above the slider value.
  Move the slider to inspect other floors.

These height cuts may include more than one closely spaced floor. The
viewer draws static geometry without game textures. Only standalone VPK
archives are supported. Objects from other archives may be missing. A
different map revision can cause misalignment. Check stairs, doors and
level transitions. Recorded paths remain available if a map fails to load.
The 2D view is unchanged.

3D REPLAY • 0.7.2
Select a player with a current position and click Close-up to follow at
a lower angle. Scroll to zoom. Reset returns to the overview. The chosen
camera view is used in MP4 exports.

Stride phase follows distance travelled. Legs and feet adapt to movement
direction. The lower-left readout estimates horizontal speed in game units
per second and describes motion, not key presses. This badge is omitted
from exports. Airborne includes both jumping and falling. Reimport the
identical file to capture airborne states and landings in older matches.
Stars and bookmarks remain. Other updates work directly with 0.7.1 replays.

3D REPLAY • 0.7.1
Enable Free camera. WASD moves across the ground plane. Q lowers the camera
and E raises it. Select Slow, Normal or Fast. Drag to orbit and tilt.
Projection stays orthographic. Double-click a figure or roster name to
follow it. Reset disables both camera modes. The follow camera uses a short
smoothing window. Players have illustrative strides and contact shadows.
The rounded surfaces still represent inferred routes.

Reimport the identical file to capture crouching in older matches. The
other changes work directly with existing 3D data. Players are rendered
standing if crouch data is unavailable.

3D REPLAY • BETA 0.7.0
Open Replay and select 3D Replay. Existing matches with 2D position data work
without reimport. Switching views keeps the same clock, player and audio mode.
Drag to orbit and tilt. Right-drag or Shift-drag to pan. Scroll or use + and −
to zoom. Click a figure or a name to select it. Follow centers the camera.
Reset returns to the overview. Clip Creator exports the selected view.
Keep the tab open during export.

Surfaces are estimated from movement samples. Jumps and uneven coverage
can produce gaps or false levels. Walls and exact rooms are missing. Stylized
players are enlarged at overview scale. Poses are illustrative, inferred from
motion. Place labels are approximate. WebGL 2 is required for 3D. Use 2D if
unavailable or try hardware acceleration. Three.js r170 is bundled locally.
Tested with Chromium and SwiftShader on Linux. Windows build is unsigned.

NEW IN 0.5.3
In 2D Replay, check Loadout to see each active item and remaining grenades.
Hover over an icon for its name. Cloud means smoke, bolt means flash,
red circle means HE, flame means molotov or incendiary and purple pulse
means decoy. A 2 indicates two flashes. The option persists between sessions.
A dash indicates missing data. Brief changes between samples may be missed.
For older imports, select the exact same file again to keep stars and bookmarks.

KILLFEED IN 0.5.4
Each kill stays for eight seconds of replay time or until the next round starts.
Up to five are shown at once. Pausing also pauses the timer. CT is blue and T is orange.
Headshots have red badges. Click Headshots to filter the event list
and timeline. The killfeed still includes all kill types. Click again to clear the filter. Next headshot seeks forward.
Click red or white markers below the round numbers to jump to a kill.
Uncheck Killfeed to clear the map. This preference is saved.

Matches from 0.5.0 already include headshots. Reimport the identical file
for weapon names, recorded team colors and ▥ Wallbang, ◎ No scope and
☀ Flash assist when available. The event picker includes text labels.

NEW IN 0.5.0
DemoCue reads local CS2 recordings across platforms. Features depend on the
recorded data. We tested one Mirage recording in all four file formats.
Premier, Competitive and pro demos have not been verified separately.
Without playable voice, recorded movement and stats are still available.
Use Player report for local drafts for FACEIT or other platforms.

For older matches, select the exact original file again to add event,
score and economy data while keeping favorites and bookmarks.
2D Replay shows the score at round start. Use All events to jump to a kill,
plant, defuse or explosion. HS means headshot. Next event advances from
the current time. Cash / gear value replaces HP with two values per active
player sampled about twice a second. A dash means no sample is available.
Incomplete recordings can omit events.

Extract the zip, run DemoCue.exe and leave the console open.
English is the default. Select Svenska in the upper right for Swedish. Use the local URL from the console if
the browser does not open. Close the console to quit. The build is unsigned.
Use one instance at a time and only import trusted demos.

Drop a .dem, .dem.zst, .dem.bz2 or .dem.gz or import from Downloads. The library checks for
files every 15 seconds while visible. Import time is shown on each card.
Search by map, filename, player or SteamID. A star marks a favorite.
Click × to remove saved analysis, audio and bookmarks. Original demos and
exports are untouched. Names, SteamIDs, chat, voice and bookmarks are stored
unencrypted under %LOCALAPPDATA%\PenguinDemoStudio\matches. Fallback is
%APPDATA%\PenguinDemoStudio\matches. Keep your original demo separately.

Select a player for solo playback. Click the waveform to seek, drag to loop
or export. Clips omit long pauses. Verify timing and context in the demo.
Scores show the last observed sides. Incomplete recordings, reconnects and
missing events can affect stats. ADR uses total completed match rounds.
Save or copy drafts before changing languages, matches or closing the tab.
No automatic report submission. Max 2 GiB input, 4 GiB decompressed.
Cross-compiled on Linux. Windows execution and real FACEIT voice were not
tested in this build. Source and dependency licenses are included.

2D REPLAY
Open Replay above Match stats. For entries from before 0.4, reimport the exact
same source file to add positions while keeping stars and bookmarks.
A differently compressed file creates a different entry.
Use the round picker, timeline, speed control or five-second jumps. The
round picker skips freeze time when available. Round colors indicate
the winning side when known. Click a dot or a name to select a player.
A dash means no active position was recorded at that time.
Positions are sampled every eight ticks and interpolated. The background
is an aggregate of recorded paths on all levels, with approximate place
labels. It is not a floor plan. Bots and warmup are omitted.
Selected voice plays one player. Next voice jumps to a segment and wraps
to the first after the last. The teal marks show speech starts. Show in
replay jumps from the compact voice track to match time. Audio sync is
approximate. Confirm timing in the original demo. Tick to report inserts
a reference in the selected player's draft without submitting anything.

NEW IN 0.4.1
Open 0.4.0 matches with replay data directly. Scroll or use + and − to zoom.
Enable Follow and select a player. Drag to pan and disable Follow.
Use Fullscreen for a larger view and Esc to exit.
Listen to one player, CT, T, everyone or no one. Green microphones indicate
recorded speech even outside your audio selection. CT and T follow side swaps.
Duplicate starts during freeze time are merged. P1, P2 etc. indicate earlier
played attempts before a restart so their audio remains accessible.

Language, zoom, follow, speed, voice mode, trails, places and volume per
SteamID persist in preferences.json in the parent directory of matches.
Volumes remain after removing a match. To reset preferences, close the
app and delete only preferences.json.

# What stays on this PC

DemoCue processes demos on this PC. The web interface connects to the local Go process on localhost port 47831. No DemoCue account or FACEIT key is needed. There is no automated report submission or background player tracking.

| Action | Data involved | How to remove it |
| --- | --- | --- |
| Browse downloads | Candidate file names, dates and sizes in the configured folder | Change the folder in Settings |
| Open a match | Last visit time, view, player IDs and selected analysis filters | Remove the match from Library |
| Import a match | Analysis, names, IDs, chat, positions and recorded audio where available | Remove the match from Library |
| Save a report | Text, player and match identifiers, markers, notes, manual outcomes and optional video ID | Delete from Reports, even after removing a match |
| Change settings | Local configuration including any custom folders or profile | Use Privacy Center to erase app data |

The Windows storage location is `%LOCALAPPDATA%\PenguinDemoStudio`. Files can be read by anyone with access to that folder. The app does not encrypt this directory. The Full edition runs a local speech process. The model stays loaded during a scan. DemoCue closes the worker at completion or cancellation and uses a 60-second idle timeout if the browser disconnects between segments. Verify its transcript against the recording before sharing.

Privacy Center targets app-owned files. Original demos, exported clips, browser history, backups and any old experimental watchlist.json require separate cleanup. If you share a PC, use a separate Windows account.

Opening external links contacts the destination. Uploading a clip or submitting a report shares whatever you include. Review names, chat, audio, subtitles and links first. Building from source contacts dependency hosts for missing files. Keep the local server off public networks.

## Optional diagnostics

Open Help → Diagnostics to review the exact file before saving. DemoCue writes the release version, channel and yes/no indicators for local speech files, secure context and browser interfaces. The speech checks only detect non-empty files at startup. The transcription worker separately verifies its required assets before use.

The file excludes player and account identifiers, file paths, URLs, feedback text, logs, timestamps, recordings, transcripts and match contents. Browser capabilities may still reveal details about your setup. Saving uses your browser’s download location. You decide whether to share the file and must delete downloaded copies separately.

## Open in CS2

Only a deliberate request launches Steam. Standard local .dem files can play directly. Compressed files, files you locate manually and names unsuitable for a console command use a local playback copy in the saved match directory. A prepared copy may use up to 4 GiB. Additional temporary space may be needed when selecting a file manually. DemoCue attempts to remove copies older than 24 hours at startup. Removing the saved match also removes its copy. Original files are left untouched. Steam and CS2 receive a local path and may connect to their own services. The optional clipboard command contains a path that may include your Windows username.

### Optional AI context
Standard skips text inference. Balanced and Advanced run locally in a browser worker.
Rendered match chat messages and matching voice transcripts receive separate scores.
The active match cache lives in memory. Scores do not enter exported evidence.
Model downloads contact Hugging Face and its delivery network on request.
Model files remain in speech until explicitly removed, including after clearing app data.

### Review progress
Checking Reviewed stores a short identifier per event in the local match state.
It includes no additional message text or audio. Removing the match removes its review marks.
Voice results must be scanned again after restart. Edited text or different scans may not match.
AI scores stay in memory and do not enter a report automatically.

The browser stores a single welcome flag (democue.welcome.1) locally. Clearing browser site data can show the welcome again.

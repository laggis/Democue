# What stays on this PC

DemoCue processes demos on this PC. The web interface connects to the local Go process on localhost port 47831. No DemoCue account or FACEIT key is needed. There is no automated report submission or background player tracking.

| Action | Data involved | How to remove it |
| --- | --- | --- |
| Browse downloads | Candidate file names, dates and sizes in the configured folder | Change the folder in Settings |
| Import a match | Analysis, names, IDs, chat, positions and recorded audio where available | Remove the match from Library |
| Save a report | Text, player and match identifiers, markers, notes, manual outcomes and optional video ID | Delete from Reports, even after removing a match |
| Change settings | Local configuration including any custom folders or profile | Use Privacy Center to erase app data |

The Windows storage location is `%LOCALAPPDATA%\PenguinDemoStudio`. Files can be read by anyone with access to that folder. The app does not encrypt this directory. The Full edition runs a local speech process. Verify its transcript against the recording before sharing.

Privacy Center targets app-owned files. Original demos, exported clips, browser history, backups and any old experimental watchlist.json require separate cleanup. If you share a PC, use a separate Windows account.

Opening external links contacts the destination. Uploading a clip or submitting a report shares whatever you include. Review names, chat, audio, subtitles and links first. Building from source contacts dependency hosts for missing files. Keep the local server off public networks.

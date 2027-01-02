# DemoCue

Review CS2 demos on Windows. Isolate player voice, search local transcripts, inspect rounds and export clips for match analysis or reports.

**[Quick start](#quick-start)** · [Download DemoCue](https://github.com/laggis/Democue/releases) · [Contribute](CONTRIBUTING.md) · [Report an issue](https://github.com/laggis/Democue/issues/new)

> Review the original audio before using a transcript in a report.

**CS2 demo review for Windows x64 · 1.0.0 Official Release · GPL-3.0-only**

[Changes](CHANGELOG.md) · [Privacy](PRIVACY.md) · [Build guide in Swedish](BYGGA.md)

## Quick start

| Download | Who should use it |
| --- | --- |
| DemoCue-v1.0.0-Windows-x64-Full-Update.zip | Existing Full users with a complete speech folder from 0.71.0 through 0.99.0 |
| DemoCue-v1.0.0-Windows-x64-Core.zip | Anyone who wants playback, analytics, clips and reports without a bundled transcription engine |

1. Close DemoCue and extract the entire ZIP into a new folder. Keep the Licenses folder.
2. For Full Update, copy the complete **speech** folder from your previous installation beside **DemoCue.exe**. This includes your downloaded models. New users who need transcription require a Full build or a compatible speech runtime.
3. Start **DemoCue.exe** and keep the console open. Use the local address it prints if the browser does not open.
4. Choose **Add demo** and select a .dem, .dem.zst, .dem.gz or .dem.bz2 recording. Open **Overview** to review incidents or **Replay** to study a round.

![Match overview with example data](docs/overview.png)

## Review a match

- **Library** keeps favourites and matches saved for later together. Press Ctrl+K for quick actions.
- **Voice & chat** lets you isolate players and check a flagged phrase against the original audio. Optional Whisper transcription supports CPU and compatible Vulkan hardware. Optional Toxicity models run locally on the CPU.
- **Review dashboard** groups findings by player. Check the context of chat, voice and possible AFK events before making a decision. Predictions can be wrong.
- **Replay and analytics** include player paths, heatmaps, highlights and comparisons. Open the original demo in CS2 for further checks.
- **Clips and reports** let you export evidence and prepare a draft. You decide what to submit.

## Help and privacy

Open **Help → Diagnostics → Run local checks** to inspect installed models and browser support for 720p video and audio. These checks do not start a scan or export. Use **Help → Release history** for changes. The interface supports English and Swedish.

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

## Updates
Settings > General > Updates uses the latest public GitHub release from laggis/Democue. Checks are manual by default. Optional startup checks reuse results for one hour per process. GitHub receives the request IP. DemoCue does not send local match data or install updates.
 
Publish a non-prerelease with a tag such as v1.0.0 and attach DemoCue-v1.0.0-Windows-x64-Full-Update.zip or DemoCue-v1.0.0-Windows-x64-Core.zip for direct links. A build artifact alone is not a release.

## Local data

The server listens on loopback. Keep it private. Imported data and reports can contain voices, player IDs, chat and private notes under `%LOCALAPPDATA%\PenguinDemoStudio`. Deleting a demo leaves saved reports intact. Delete those under Reports or clear app data in Privacy Center. Manage original demos and exported files separately. External links open third-party sites. No FACEIT key, scraping or automatic report submission is required.

## Development

See [testing](CONTRIBUTING.md) and [security](SECURITY.md). GitHub Actions tests and packages Core on push and pull request. Version tags starting with v also build Full. A manual run can opt into Full. The workflow uploads build artifacts only.

## Licensing

DemoCue is distributed under the [GNU General Public License version 3 only](LICENSE) (SPDX `GPL-3.0-only`), without warranty. Bundled third-party components retain their [respective notices](LICENSES.txt). See also the [Three.js](src/THREE-LICENSE.txt), [Whisper](speech/LICENSE-Whisper.txt) and [whisper.cpp](speech/LICENSE-whisper-cpp.txt) licenses.

DemoCue is an independent community project. It is not affiliated with Valve or FACEIT.

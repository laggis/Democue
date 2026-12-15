# DemoCue

**CS2 demo review for Windows x64 · 0.27.0 Public Beta · GPL-3.0-only**

Find a moment in a match, hear one player at a time and turn the relevant audio into a clip. DemoCue runs locally in your browser. The official build is free, with no ads, subscription or required account.

[Quick start](#quick-start) · [Build](#build-from-source) · [Svenska](BYGGA.md) · [Changes](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Privacy](PRIVACY.md)

![Review one player's voice track and jump to a round in Mirage](docs/review.png)

## Quick start

Download **DemoCue-v0.27.0-Windows-x64-Full.zip** from GitHub Releases for transcription or choose **Core** for a smaller download. The source archive is for developers. The interface supports English and Swedish.

Extract a Windows ZIP into a new folder. Run **DemoCue.exe** and open [localhost:47831](http://localhost:47831/) if needed. Keep the console open while reviewing. Close it to quit.

| Package | Features |
| --- | --- |
| Core | Library, recorded voice playback, analytics, highlights, 2D and 3D replay, clips and reports |
| Full | Core plus offline Whisper Base transcription and phrase search on the CPU |

1. Select **Add demo** and choose a .dem, .dem.zst, .dem.bz2 or .dem.gz file.
2. Open **Review & report** and choose a player. Voice availability depends on the recording. Keep the Full package's speech folder beside the EXE for transcription.
3. Listen to the original audio before quoting a transcript. Words and timing can be wrong. Recorded paths approximate the map. Reports and outcomes are recorded manually.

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

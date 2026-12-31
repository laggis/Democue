# DemoCue 1.0.0 · Full source

Both Full builds have the same DemoCue features. Extract the entire project into a short path such as C:\Dev\DemoCue and use a fresh destination when unpacking the output.

| Windows x64 command | What it builds | Prerequisites |
| --- | --- | --- |
| build-full.cmd | DemoCue with the verified upstream whisper.cpp 1.8.2 runtime | Go 1.26.5 |
| build-from-source.cmd | DemoCue and the bundled whisper.cpp CPU engine from C/C++ source | Go 1.26.5, CMake 3.31 and Visual Studio 2022 Build Tools with Desktop development with C++ and Windows SDK |
| build.cmd | Core without speech recognition | Go 1.26.5 |

Open the ZIP in dist and extract all files together. Keep the matching speech folder with DemoCue.exe. The source-built worker links whisper and ggml statically. Its SHA-256 is compiled into DemoCue. The model and licenses are checked against the pinned manifest. Do not mix workers between builds.

The GitHub source distribution downloads missing speech assets during packaging. The offline archive supplies both original assets under .cache. Its model file is trained multilingual Whisper Base data, not a program that can be compiled from the C++ files. The archive excludes training data, Go, Visual Studio, CMake and the operating system. Keep .cache and dist out of Git.

## Source inventory

- src contains the Go server, UI, local report and voice features and the packaging commands. src/vendor holds Go dependencies generated with go mod vendor. Regenerate after dependency updates.
- third_party/whisper.cpp includes the CPU CLI sources and ggml from upstream v1.8.2. The top-level CMake file skips JavaScript package generation. The examples build selects only the CLI. Unrelated samples, bindings, model files, tests and other applications are omitted. Upstream archive SHA-256 bcee25589bb8052d9e155369f6759a05729a2022d2a8085c1aa4345108523077.
- third_party/three includes the readable Three.js r170 module corresponding to the minified distribution. To work on it, copy three.module.js to src/three.module.min.js and rebuild.
- third_party/map includes the JavaScript modules distributed by @gmvjs and fzstd. From the project root run the following in PowerShell with esbuild 0.25.0 installed to regenerate the embedded reader.

```powershell
$env:NODE_PATH = (Resolve-Path .\third_party\map\packages).Path
esbuild third_party/map/input.js --bundle --format=esm --minify --outfile=src/s2.mjs
```

The optional Windows icon resource can be regenerated from src with the following command. This step requires network access to fetch the tool if missing.

```powershell
go run github.com/akavel/rsrc@v0.10.2 -arch amd64 -ico democue.ico -o icon_windows_amd64.syso
```

Third-party code retains its original notices. See LICENSES.txt, the bundled component licenses and the project LICENSE. For binary distribution provide the matching source including third_party and src/vendor.

### Optional Vulkan worker

Run `build-from-source.cmd -vulkan` with the Vulkan SDK on PATH. The build hashes the separate static executable and embeds its digest in DemoCue. Keep speech/vulkan/whisper-cli.exe with its matching DemoCue.exe. The loader comes from the graphics driver. CPU builds do not need the SDK.

The distributed Windows Full Vulkan worker uses the included modified whisper.cpp sources. The CLI adds a device probe, skips dynamic backend discovery for the static Vulkan build and reports GPU initialization to the host. Explicit algorithm includes support libc++. The cross-build uses LLVM-MinGW x64 UCRT, Vulkan headers 1.4.309, glslc and a native GCC shader generator. See docs/build-vulkan-linux.sh for equivalent CMake settings. The distributed CPU worker uses the same modified source and compiler without Vulkan. Both expose the private framed stdin protocol in examples/cli/democue.hpp. The legacy build-full.cmd uses the upstream one-shot CPU runtime. Use build-from-source.cmd to compile the persistent CPU worker.

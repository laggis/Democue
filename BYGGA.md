# Bygg DemoCue på Windows 11

## Fullständig version med Whisper

**Enklast** är att köra build-full.cmd. Du bygger DemoCue med alla funktioner och använder en färdig, kontrollerad Whisper-motor.

**Vill du även kompilera Whisper själv?** Installera Go 1.26.5, Visual Studio 2022 Build Tools med Desktop development with C++ och Windows SDK samt CMake 3.31 i PATH. Packa upp i en kort sökväg, exempelvis C:\Dev\DemoCue. Kör build-from-source.cmd. Du får ett paket som slutar på Full-Source.zip i dist. Motorn byggs som ett separat program. Behåll hela speech-mappen bredvid DemoCue.exe.

I offlinepaketet ligger den tränade Base-modellen och den valfria färdiga motorn under .cache. Behåll mappen lokalt. Lägg bara upp källkodspaketet på GitHub. Go-beroendena ingår i src/vendor. C++-koden för Whisper finns i third_party/whisper.cpp. Se även FULL-SOURCE.md.

## Snabbbygge

1. Packa upp källkoden i en ny mapp. Öppna mappen som innehåller build.cmd och src.
2. Installera [Go för Windows x64](https://go.dev/dl/) version 1.26.5 eller senare. Öppna ett nytt PowerShell-fönster och kontrollera med `go version`.
3. Dubbelklicka på **build-full.cmd** för lokal röstsökning och transkribering. Välj **build.cmd** för en mindre version med vanlig röstuppspelning.
4. Öppna **dist**. Packa upp ZIP-filen i en ny mapp och kör **DemoCue.exe**. Låt speech ligga bredvid programmet i Full.
5. Öppna [DemoCue](http://localhost:47831/). Avsluta genom att stänga konsolfönstret. Stäng en äldre version först om porten är upptagen.

Om .cache saknas hämtar Full cirka 152 MB till .cache. Du kan själv lägga originalfilerna whisper-bin-x64.zip och ggml-base.bin där före bygget. Vid fel på SHA-256, ta bort den felande cachefilen och försök igen. Avbryt om felet återkommer.

## Bygg enbart EXE-filen

Öppna PowerShell i projektmappen på Windows x64 och kör följande.

```powershell
Set-Location .\src
go build -mod=vendor -buildvcs=false -trimpath -ldflags="-s -w" -o ..\DemoCue.exe .
Set-Location ..
```

Nu ligger DemoCue.exe i projektmappen. Bygg om efter ändringar i HTML, CSS, JavaScript eller Go. Använd Full-paketet om du behöver transkribering.

## Första uppladdningen till GitHub

DemoCue använder GPL-3.0-only. Behåll LICENSE och src/LICENSE identiska. Behåll tredjepartslicenserna. Skapa ett tomt privat repo med namnet DemoCue utan förvalda filer. Installera [Git](https://git-scm.com/download/win). Öppna PowerShell i projektmappen och kör följande.

```powershell
git init -b main
git add .
git status --short
git diff --cached --stat
```

Kontrollera att .github/workflows/build.yml finns med och att inga privata filer, inspelningar, nycklar eller byggresultat ingår. Ersätt DITT-KONTO med ditt GitHub-namn.

```powershell
git commit -m "Prepare DemoCue 1.0.0 for Windows"
git remote add origin https://github.com/DITT-KONTO/DemoCue.git
git push -u origin main
```

Kontrollera Windows-bygget under Actions. Testa Full på en ren Windows-dator med en egen demo, röstsökning och MP4-export. När du är redo kan du göra repot publikt och bifoga båda Windows-paketen och motsvarande källkods-ZIP under Releases med taggen v1.0.0. GitHubs automatiska källkodsarkiv kräver att användaren bygger programmet själv.

Markera utgåvan som en förhandsversion. Använd samma kodversion för båda programmen och källkoden. Om du ändrar något behöver du bygga om paketen och skapa nya kontrollsummor. Publicera aldrig mappen med privata appdata.

## Kontrollera en nedladdad fil

Kör kommandot i mappen med ZIP-filen och jämför resultatet med SHA256SUMS för samma utgåva.

```powershell
Get-FileHash .\DemoCue-v1.0.0-Windows-x64-Full.zip -Algorithm SHA256
```

För både CPU och Vulkan behövs även Vulkan SDK inklusive glslc. Kör build-from-source.cmd -vulkan i en kommandotolk. build-full.cmd använder bara CPU.

Windows Full 1.0.0 behåller modellen i minnet under granskningen. Kör build-from-source.cmd för att bygga den nya CPU-motorn. build-full.cmd använder originalmotorn som startar om för varje segment.

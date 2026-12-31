// Run from src with go run ./cmd/build [-speech | -source].
package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const version = "1.0.0"
const runtimeZip = "whisper-bin-x64.zip"
const model = "ggml-base.bin"

func check(err error) {
	if err != nil {
		panic(err)
	}
}
func open(name string) *os.File { f, e := os.Open(name); check(e); return f }
func copyFile(dest string, src io.Reader) {
	f, e := os.Create(dest)
	check(e)
	_, e = io.Copy(f, src)
	closeErr := f.Close()
	check(e)
	check(closeErr)
}
func verify(path, want string) {
	f := open(path)
	defer f.Close()
	h := sha256.New()
	_, e := io.Copy(h, f)
	check(e)
	if fmt.Sprintf("%x", h.Sum(nil)) != want {
		panic("SHA-256 mismatch: " + path + " (discard this file and retry)")
	}
}
func cached(name, url, hash string) string {
	path := filepath.Join(".cache", name)
	if _, e := os.Stat(path); os.IsNotExist(e) {
		fmt.Println("Downloading", url)
		c := http.Client{Timeout: 20 * time.Minute}
		r, e := c.Get(url)
		check(e)
		defer r.Body.Close()
		if r.StatusCode != 200 {
			panic(r.Status)
		}
		f, e := os.CreateTemp(".cache", "download-*")
		check(e)
		defer os.Remove(f.Name())
		_, e = io.Copy(f, io.LimitReader(r.Body, 200<<20))
		ce := f.Close()
		check(e)
		check(ce)
		verify(f.Name(), hash)
		check(os.Rename(f.Name(), path))
	} else {
		check(e)
		verify(path, hash)
	}
	return path
}
func speechFiles(dir string) []string {
	check(os.MkdirAll(".cache", 0755))
	data, e := os.ReadFile("Speech-SHA256.txt")
	check(e)
	hashes := map[string]string{}
	for _, line := range strings.Split(strings.TrimSpace(string(data)), "\n") {
		p := strings.Fields(line)
		if len(p) != 2 {
			panic("Invalid speech manifest")
		}
		hashes[p[1]] = p[0]
	}
	archive := cached(runtimeZip, "https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.2/"+runtimeZip, "b1514ebc099765e39fa37eb780b92a140a94c86bb0b3b3d98226b38825979732")
	z, e := zip.OpenReader(archive)
	check(e)
	defer z.Close()
	check(os.Mkdir(filepath.Join(dir, "speech"), 0755))
	var paths []string
	for _, name := range []string{"LICENSE-Whisper.txt", "LICENSE-whisper-cpp.txt", model, "ggml-base.dll", "ggml-cpu.dll", "ggml.dll", "whisper-cli.exe", "whisper.dll"} {
		rel := "speech/" + name
		var input io.ReadCloser
		switch name {
		case model:
			input = open(cached(model, "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/"+model, hashes[rel]))
		case "LICENSE-Whisper.txt", "LICENSE-whisper-cpp.txt":
			input = open(rel)
		default:
			input, e = z.Open("Release/" + name)
			check(e)
		}
		path := filepath.Join(dir, rel)
		copyFile(path, input)
		check(input.Close())
		verify(path, hashes[rel])
		paths = append(paths, rel)
	}
	return paths
}
func main() {
	log.SetFlags(0)
	defer func() {
		if err := recover(); err != nil {
			log.Fatal(err)
		}
	}()
	full := flag.Bool("speech", false, "include verified Whisper CPU runtime and multilingual Base model")
	source := flag.Bool("source", false, "compile the Windows CPU worker with CMake and Visual Studio")
	vulkan := flag.Bool("vulkan", false, "also compile the optional Vulkan worker with -source")
	flag.Parse()
	if *vulkan && !*source {
		panic("-vulkan requires -source")
	}
	if *source && *full {
		panic("Choose -source or -speech")
	}
	if *source && runtime.GOOS != "windows" {
		panic("The native source build needs Windows x64, Visual Studio C++ and CMake")
	}
	if flag.NArg() != 0 {
		panic("Usage: go run ./cmd/build [-speech | -source]")
	}
	if _, e := os.Stat("go.mod"); e != nil {
		panic("Run from the src directory")
	}
	check(os.Chdir(".."))
	kind := "Core"
	if *full {
		kind = "Full"
	}
	if *source {
		kind = "Full-Source"
	}
	check(os.MkdirAll("dist", 0755))
	stage, e := os.MkdirTemp("dist", "build-*")
	check(e)
	defer os.RemoveAll(stage)
	out, e := filepath.Abs(filepath.Join(stage, "DemoCue.exe"))
	check(e)
	fmt.Println("Building DemoCue", version, kind, "for Windows x64")
	flags := "-ldflags=-s -w"
	var built []string
	if *source {
		worker := compileWorker(stage, false)
		var hash string
		built, hash = packageWorker(stage, worker)
		flags += " -X main.builtWhisperSHA=" + hash
		if *vulkan {
			worker := compileWorker(stage, true)
			rel := "speech/vulkan/whisper-cli.exe"
			dst := filepath.Join(stage, rel)
			check(os.MkdirAll(filepath.Dir(dst), 0755))
			f := open(worker)
			copyFile(dst, f)
			check(f.Close())
			hash := digest(dst)
			flags += " -X main.builtVulkanSHA=" + hash
			manifest, e := os.OpenFile(filepath.Join(stage, "Speech-SHA256.txt"), os.O_APPEND|os.O_WRONLY, 0644)
			check(e)
			_, e = fmt.Fprintf(manifest, "%s  %s\n", hash, rel)
			check(e)
			check(manifest.Close())
			built = append(built, rel)
		}
	}
	cmd := exec.Command("go", "build", "-mod=vendor", "-buildvcs=false", "-trimpath", flags, "-o", out, ".")
	cmd.Dir = "src"
	cmd.Env = append(os.Environ(), "GOOS=windows", "GOARCH=amd64", "CGO_ENABLED=0")
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	check(cmd.Run())
	files := []string{"LICENSES.txt", "src/THREE-LICENSE.txt", "src/ai96/ORT-LICENSE", "src/ai96/Tokenizer-LICENSE", "src/ai96/ORT-ThirdPartyNotices.txt"}
	license, err := os.ReadFile("LICENSE")
	check(err)
	embedded, err := os.ReadFile("src/LICENSE")
	check(err)
	if !bytes.Equal(license, embedded) || len(license) < 30000 {
		panic("Check LICENSE and src/LICENSE")
	}
	files = append(files, "LICENSE")
	if *full {
		files = append(files, "Speech-SHA256.txt")
	}
	for _, p := range files {
		dest := filepath.Join(stage, p)
		check(os.MkdirAll(filepath.Dir(dest), 0755))
		src := open(p)
		copyFile(dest, src)
		check(src.Close())
	}
	files = append(files, "DemoCue.exe")
	if *full {
		files = append(files, speechFiles(stage)...)
	}
	files = append(files, built...)
	name := "DemoCue-v" + version + "-Windows-x64-" + kind + ".zip"
	temp := filepath.Join(stage, name)
	f, e := os.Create(temp)
	check(e)
	z := zip.NewWriter(f)
	for _, p := range files {
		w, e := z.Create(archiveName(p))
		check(e)
		src := open(filepath.Join(stage, p))
		_, e = io.Copy(w, src)
		check(src.Close())
		check(e)
	}
	check(z.Close())
	check(f.Close())
	check(os.Rename(temp, filepath.Join("dist", name)))
	fmt.Println("Extract the entire ZIP and run DemoCue.exe:", filepath.Join("dist", name))
}

// Stage files at their original paths so the speech builder can verify them first.
func archiveName(p string) string {
	switch {
	case p == "DemoCue.exe" || strings.HasPrefix(p, "speech/"):
		return p
	case p == "Speech-SHA256.txt":
		return "speech/" + p
	default:
		return "Licenses/" + filepath.Base(p)
	}
}

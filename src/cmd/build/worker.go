package main

import (
	"crypto/sha256"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func compileWorker(stage string) string {
	build := filepath.Join(stage, "cm")
	run := func(args ...string) {
		c := exec.Command("cmake", args...)
		c.Stdout = os.Stdout
		c.Stderr = os.Stderr
		check(c.Run())
	}
	run("-S", "third_party/whisper.cpp", "-B", build, "-A", "x64", "-DCMAKE_POLICY_VERSION_MINIMUM=3.5", "-DCMAKE_POLICY_DEFAULT_CMP0091=NEW", "-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded", "-DBUILD_SHARED_LIBS=OFF", "-DGGML_NATIVE=OFF", "-DGGML_OPENMP=OFF", "-DWHISPER_BUILD_TESTS=OFF", "-DWHISPER_BUILD_EXAMPLES=ON", "-DWHISPER_BUILD_SERVER=OFF")
	run("--build", build, "--config", "Release", "--target", "whisper-cli", "--parallel", "4")
	worker := filepath.Join(build, "bin", "Release", "whisper-cli.exe")
	if _, err := os.Stat(worker); os.IsNotExist(err) {
		worker = filepath.Join(build, "bin", "whisper-cli.exe")
	}
	return worker
}
func digest(path string) string {
	f := open(path)
	defer f.Close()
	h := sha256.New()
	_, err := io.Copy(h, f)
	check(err)
	return fmt.Sprintf("%x", h.Sum(nil))
}
func packageWorker(stage, worker string) ([]string, string) {
	check(os.MkdirAll(".cache", 0755))
	check(os.MkdirAll(filepath.Join(stage, "speech"), 0755))
	manifest, e := os.ReadFile("Speech-SHA256.txt")
	check(e)
	hashes := map[string]string{}
	for _, line := range strings.Split(strings.TrimSpace(string(manifest)), "\n") {
		fields := strings.Fields(line)
		if len(fields) != 2 {
			panic("Invalid speech manifest")
		}
		hashes[fields[1]] = fields[0]
	}
	var generated strings.Builder
	paths := []string{"Speech-SHA256.txt"}
	exeHash := digest(worker)
	for _, name := range []string{"LICENSE-Whisper.txt", "LICENSE-whisper-cpp.txt", model, "whisper-cli.exe"} {
		rel := "speech/" + name
		path := rel
		want := hashes[rel]
		switch name {
		case model:
			path = cached(model, "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/"+model, want)
		case "whisper-cli.exe":
			path = worker
			want = exeHash
		}
		dest := filepath.Join(stage, rel)
		f := open(path)
		copyFile(dest, f)
		check(f.Close())
		verify(dest, want)
		fmt.Fprintf(&generated, "%s  %s\n", want, rel)
		paths = append(paths, rel)
	}
	check(os.WriteFile(filepath.Join(stage, "Speech-SHA256.txt"), []byte(generated.String()), 0644))
	return paths, exeHash
}

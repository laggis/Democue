package main

import (
	"crypto/sha256"
	"debug/pe"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func compileWorker(stage string, vulkan bool) string {
	build := filepath.Join(stage, "cm")
	run := func(args ...string) {
		c := exec.Command("cmake", args...)
		// Do not inherit a generator platform from a different CMake project.
		for _, entry := range os.Environ() {
			key, _, _ := strings.Cut(entry, "=")
			switch strings.ToUpper(key) {
			case "CMAKE_GENERATOR", "CMAKE_GENERATOR_PLATFORM", "CMAKE_GENERATOR_INSTANCE", "CMAKE_GENERATOR_TOOLSET":
				continue
			}
			c.Env = append(c.Env, entry)
		}
		c.Stdout = os.Stdout
		c.Stderr = os.Stderr
		check(c.Run())
	}
	if !strings.EqualFold(os.Getenv("VSCMD_ARG_TGT_ARCH"), "x64") {
		panic("Run build-from-source.cmd to initialize the x64 MSVC environment.")
	}
	for _, tool := range []string{"cl.exe", "nmake.exe", "rc.exe", "cmake.exe"} {
		if _, err := exec.LookPath(tool); err != nil {
			panic("Missing " + tool + ". Run build-from-source.cmd with MSVC, Windows SDK and CMake installed.")
		}
	}
	if vulkan {
		build += "-vulkan"
	}
	args := configureArgs(build)
	if vulkan {
		args = append(args, "-DGGML_VULKAN=ON")
	}
	run(args...)
	run("--build", build, "--target", "whisper-cli")
	worker := filepath.Join(build, "bin", "whisper-cli.exe")
	check(checkAMD64(worker))
	return worker
}
func configureArgs(build string) []string {
	return []string{"-S", "third_party/whisper.cpp", "-B", build, "-G", "NMake Makefiles", "-DCMAKE_BUILD_TYPE=Release", "-DCMAKE_POLICY_VERSION_MINIMUM=3.5", "-DCMAKE_POLICY_DEFAULT_CMP0091=NEW", "-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded", "-DBUILD_SHARED_LIBS=OFF", "-DGGML_NATIVE=OFF", "-DGGML_OPENMP=OFF", "-DWHISPER_BUILD_TESTS=OFF", "-DWHISPER_BUILD_EXAMPLES=ON", "-DWHISPER_BUILD_SERVER=OFF"}
}
func checkAMD64(path string) error {
	binary, err := pe.Open(path)
	if err != nil {
		return err
	}
	defer binary.Close()
	if binary.Machine != pe.IMAGE_FILE_MACHINE_AMD64 {
		return fmt.Errorf("Expected x64 whisper-cli.exe, got PE machine %#x", binary.Machine)
	}
	return nil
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

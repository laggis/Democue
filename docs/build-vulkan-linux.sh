#!/bin/bash
# From the directory containing DemoCue, llvm (LLVM-MinGW) and vk (Debian libvulkan-dev, glslc and libshaderc1 extracted). Use CMake on PATH or in deps/cmake/data/bin.
set -e
export PATH="$PWD/llvm/bin:$PWD/deps/cmake/data/bin:$PATH" LD_LIBRARY_PATH="$PWD/vk/usr/lib/x86_64-linux-gnu"
echo 'LIBRARY vulkan-1.dll
EXPORTS
vkCmdCopyBuffer
vkGetPhysicalDeviceFeatures2
vkGetInstanceProcAddr' >vk.def
x86_64-w64-mingw32-dlltool -d vk.def -l libvulkan-1.a
echo 'set(CMAKE_C_COMPILER /usr/bin/gcc)
set(CMAKE_CXX_COMPILER /usr/bin/g++)' >host.cmake
cmake -S DemoCue/third_party/whisper.cpp -B winvk -DCMAKE_SYSTEM_NAME=Windows -DCMAKE_SYSTEM_PROCESSOR=x86_64 -DCMAKE_C_COMPILER=x86_64-w64-mingw32-clang -DCMAKE_CXX_COMPILER=x86_64-w64-mingw32-clang++ -DCMAKE_RC_COMPILER=x86_64-w64-mingw32-windres -DCMAKE_EXE_LINKER_FLAGS=-static -DCMAKE_BUILD_TYPE=Release -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF -DGGML_VULKAN=ON -DVulkan_LIBRARY=$PWD/libvulkan-1.a -DVulkan_INCLUDE_DIR=$PWD/vk/usr/include -DVulkan_GLSLC_EXECUTABLE=$PWD/vk/usr/bin/glslc -DGGML_VULKAN_SHADERS_GEN_TOOLCHAIN=$PWD/host.cmake
cmake --build winvk --target whisper-cli -j5

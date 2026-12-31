// Private stdin/stdout protocol. One model per worker, one independent decode
// per frame. Never send text back through the command parser.
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif
#include <memory>
#include <sstream>

static int democue_worker(const char * model, bool gpu) {
#ifdef _WIN32
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    whisper_log_set(cb_log_disable, nullptr);
    auto cp = whisper_context_default_params();
    cp.use_gpu = gpu;
    cp.flash_attn = true;
    std::unique_ptr<whisper_context, decltype(&whisper_free)> ctx(
        whisper_init_from_file_with_params(model, cp), whisper_free);
    if (!ctx) return 2;
#ifdef GGML_USE_VULKAN
    extern thread_local bool democue_gpu_active;
    if (gpu && !democue_gpu_active) return 3;
#else
    if (gpu) return 3;
#endif
    char header[128];
    while (fgets(header, sizeof header, stdin)) {
        int bytes, threads, verify, translate;
        char language[8];
        if (sscanf(header, "%d %d %d %d %7s", &bytes, &threads, &verify, &translate, language)!=5 ||
            bytes < 8000 || bytes > 57600000 || bytes%2 || threads<1) return 4;
        std::vector<int16_t> pcm(bytes/2);
        if (fread(pcm.data(), 1, bytes, stdin) != (size_t)bytes) return 5;
        std::vector<float> samples(pcm.size());
        for (size_t j=0; j<pcm.size(); ++j) samples[j]=pcm[j]/32768.0f;

        auto p = whisper_full_default_params(verify ? WHISPER_SAMPLING_GREEDY : WHISPER_SAMPLING_BEAM_SEARCH);
        p.language=language;
        p.n_threads=threads;
        p.no_context=true;
        p.n_max_text_ctx=0;
        p.translate=translate!=0;
        p.print_progress=p.print_realtime=p.print_special=false;
        p.token_timestamps=true;
        p.max_len=72;
        p.split_on_word=true;
        p.thold_pt=0.01f;
        p.greedy.best_of=verify ? 1 : whisper_full_default_params(WHISPER_SAMPLING_GREEDY).greedy.best_of;
        if (verify) p.temperature_inc=0;
        if (whisper_full(ctx.get(),p,samples.data(),(int)samples.size())) return 6;
        std::ostringstream result;
        if (std::string(language) == "auto") {
            const int id = whisper_full_lang_id(ctx.get());
            if (id >= 0) {
                const char * code = whisper_lang_str(id);
                if (code) result << "DC_LANG=" << code << "\n";
            }
        }
        for (int i=0; i<whisper_full_n_segments(ctx.get()); ++i) {
            result << "[" << to_timestamp(whisper_full_get_segment_t0(ctx.get(),i))
                   << " --> " << to_timestamp(whisper_full_get_segment_t1(ctx.get(),i))
                   << "] " << whisper_full_get_segment_text(ctx.get(),i) << "\n";
        }
        const auto text=result.str();
        if (text.size()>8388608) return 7;
        printf("DC61 %u\n",(unsigned)text.size());
        if (fwrite(text.data(),1,text.size(),stdout)!=text.size() || fflush(stdout)) return 8;
    }
    return 0;
}

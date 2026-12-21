#!/bin/bash
set -euo pipefail
cd "$HOME"
if [[ ! -x moteur/bin/ollama ]]; then
 mkdir -p moteur
 curl --retry 3 -fsSL https://ollama.com/download/ollama-linux-amd64.tar.zst -o ollama.tar.zst
 tar --zstd -xf ollama.tar.zst -C moteur
 rm ollama.tar.zst
fi
exe="$HOME/moteur/bin/ollama"
"$exe" serve &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for n in {1..40};do
 kill -0 "$pid" || exit 1
 if "$exe" list >/dev/null 2>&1; then break; fi
 sleep 1
done
if ! "$exe" show qwen2.5:1.5b >/dev/null 2>&1; then "$exe" pull qwen2.5:1.5b; fi
echo "Sora IA prête"
wait "$pid"

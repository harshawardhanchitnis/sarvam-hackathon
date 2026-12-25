#!/bin/sh
# Fetches the two public pieces the laugh detector needs, checks them, and puts them beside laugh.js.
set -eu
here=$(cd "$(dirname "$0")/../.." && pwd); to="$here/public/paper"; tmp=$(mktemp -d)
curl -fsS -o "$tmp/yamnet.tflite" https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite
echo "4d8b4a53282dc83ef04e3e7dbc4fbc98082e34e44ed798e16c3a0cdd4c584faf  $tmp/yamnet.tflite" | sha256sum -c -
(cd "$tmp" && npm pack --silent @mediapipe/tasks-audio@1.1.1 >/dev/null && tar -xzf mediapipe-tasks-audio-1.1.1.tgz)   # the last one that runs in Safari
mkdir -p "$to/mp/1.1.1/wasm"; p="$tmp/package"
cp "$tmp/yamnet.tflite" "$to/"; cp "$p/audio_bundle.mjs" "$to/mp/1.1.1/"
cp "$p"/wasm/audio_wasm_module_internal.js "$p"/wasm/audio_wasm_module_internal.wasm "$to/mp/1.1.1/wasm/"
rm -r "$tmp"; du -sh "$to/mp" "$to/yamnet.tflite"

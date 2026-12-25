#!/bin/sh
# Fetches the two public pieces the laugh detector needs, checks them, and puts them beside laugh.js.
set -eu
here=$(cd "$(dirname "$0")/../.." && pwd); to="$here/public/paper"; tmp=$(mktemp -d)
curl -fsS -o "$tmp/yamnet.tflite" https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite
echo "4d8b4a53282dc83ef04e3e7dbc4fbc98082e34e44ed798e16c3a0cdd4c584faf  $tmp/yamnet.tflite" | sha256sum -c -
(cd "$tmp" && npm pack --silent @mediapipe/tasks-audio@1.5.0 >/dev/null && tar -xzf mediapipe-tasks-audio-1.5.0.tgz)
mkdir -p "$to/mp/wasm"; p="$tmp/package"
cp "$tmp/yamnet.tflite" "$to/"; cp "$p/audio_bundle.mjs" "$to/mp/"; cp "$p/LICENSE" "$to/mp/LICENSE.txt"; cp "$p/NOTICE" "$to/mp/NOTICE.txt"
cp "$p"/wasm/audio_wasm_internal.js "$p"/wasm/audio_wasm_internal.wasm "$p"/wasm/audio_wasm_module_internal.js "$p"/wasm/audio_wasm_module_internal.wasm "$to/mp/wasm/"
rm -r "$tmp"; du -sh "$to/mp" "$to/yamnet.tflite"

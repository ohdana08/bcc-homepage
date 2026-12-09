#!/bin/sh
# classroom/zoo3d.js 를 다시 만든다. three.js 는 저장소 의존성이 아니라서 임시로 받아 쓴다.
# 사용: sh scripts/build-zoo3d.sh   (결과물은 필요한 부분만 묶어 압축한 한 파일이라 외부 접속이 필요 없다)
set -e
TMP=$(mktemp -d)
(cd "$TMP" && npm pack three@0.187.0 --silent >/dev/null && tar xzf three-*.tgz)
npx --yes esbuild@0.28.2 scripts/zoo3d.src.js --bundle --minify --format=esm --target=es2020 \
  --alias:three="$TMP/package/build/three.module.js" --outfile=classroom/zoo3d.js \
  --banner:js="/* three.js r187 (MIT, https://threejs.org) + BCC zoo scene. Built from scripts/zoo3d.src.js */"
rm -rf "$TMP"
ls -l classroom/zoo3d.js

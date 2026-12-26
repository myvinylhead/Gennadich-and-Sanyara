#!/bin/sh
# Запуск из корня проекта. Убираем швы между четырьмя панелями.
set -eu
{
  echo '// tools/ending-art.sh — четыре кадра эпилога для file://'
  i=0
  for pos in +4+4 +840+4 +4+474 +840+474; do
    i=$((i+1))
    printf "GS.IMAGE_DATA['story/finale%s']='data:image/webp;base64," "$i"
    magick art_refs/Cutscenes/ending.png -crop "828x462$pos" +repage -resize '640x360!' -strip PNG24:- | cwebp -quiet -q 93 -sharp_yuv -o - -- - | base64 | tr -d '\n'
    echo "';"
  done
} > js/data/ending.js

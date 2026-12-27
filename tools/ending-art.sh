#!/bin/sh
# Запуск из корня проекта. Крупный план хвоста оставляет место для диалога.
set -eu
panel() {
  printf "GS.IMAGE_DATA['story/finale%s']='data:image/webp;base64," "$1"
  magick "$2" -crop "$3" +repage -resize '640x360!' -strip PNG24:- | cwebp -quiet -q 93 -sharp_yuv -o - -- - | base64 | tr -d '\n'
  echo "';"
}
{
  echo '// tools/ending-art.sh — эпилог для file://'
  sheet=art_refs/Cutscenes/ending.png
  portal=art_refs/Cutscenes/portal.webp
  panel 1 "$sheet" 828x462+4+4
  panel 2 "$sheet" 828x462+840+4
  panel 3 "$sheet" 828x462+4+474
  panel 4 "$portal" 832x468+406+473
  panel 5 "$portal" 1672x941+0+0
  printf "GS.IMAGE_DATA['story/credits']='data:image/webp;base64,"
  cwebp -quiet -resize 900 360 -q 94 -sharp_yuv art_refs/Cutscenes/credits.webp -o - | base64 | tr -d '\n'
  echo "';"
  printf "GS.IMAGE_DATA['max2/sleep']='data:image/png;base64,"
  base64 < art_refs/MAX-01/sleep.png | tr -d '\n'
  echo "';"
} > js/data/ending.js

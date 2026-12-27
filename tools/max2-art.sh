#!/bin/sh
# Запуск из корня проекта. Контуры заданы на сетке 150 × 68.
set -eu
tmp=$(mktemp -d)
trap 'rm -f "$tmp"/*.png; rmdir "$tmp"' EXIT
magick art_refs/MAX-01/normal.png -resize 150x68! -channel A -threshold 45% +channel "$tmp/src.png"
part() {
  magick "$tmp/src.png" \( -size 150x68 xc:none -fill white -draw "polygon $2" \) -compose DstIn -composite -crop "$3" +repage "$tmp/$1.png"
}
part head '0,31 19,30 19,16 47,14 62,22 57,43 49,51 40,60 39,67 23,67 20,55 0,55' 63x54+0+14
# На шее под поворотной головой оставляем только шерсть, без второго уха и челюсти.
part body '39,0 111,0 116,33 118,50 111,57 81,54 66,56 49,53 44,37' 80x58+39+0
magick "$tmp/body.png" \( "$tmp/src.png" -crop 22x38+61+18 +repage -flop \) \
  -geometry +0+18 -compose SrcAtop -composite "$tmp/body.png"
part front '43,64 54,51 58,37 76,36 70,53 58,67 43,67' 34x32+43+36
part back '93,36 111,33 125,66 101,67 90,47' 36x35+90+33
part tail '113,0 149,0 149,48 116,46 110,37 118,33' 40x49+110+0
part ear '44,30 46,23 51,19 57,20 60,27 56,34 51,36' 17x18+44+19
# Под подвижным ухом — шерсть. Удаляем остаток лапы на срезе морды.
magick "$tmp/head.png" -fill '#383451' -draw 'polygon 45,16 47,9 52,6 57,7 59,13 55,20 51,21' \
  \( -size 63x54 xc:none -fill white -draw "rectangle 0,42 23,53" \) -compose DstOut -composite "$tmp/head.png"
# Два выражения из той же морды. При закрытии пасти сначала убираем нижнюю челюсть.
magick -size 63x54 xc:none -fill white -draw 'polygon 23,41 42,31 45,33 47,38 39,52 23,53' "$tmp/mask.png"
magick "$tmp/head.png" "$tmp/mask.png" -compose DstIn -composite "$tmp/jaw.png"
magick "$tmp/head.png" "$tmp/mask.png" -compose DstOut -composite \
  "$tmp/jaw.png" -geometry +0-4 -compose Over -composite "$tmp/grin.png"
magick "$tmp/head.png" -fill '#443451' -draw 'ellipse 35,26 5,4 0,360' \
  -stroke '#170f29' -strokewidth 2 -draw 'polyline 30,26 35,27 40,24' "$tmp/blink.png"
for key in body head grin blink front back tail ear; do
  printf "GS.IMAGE_DATA['max2/%s']='data:image/png;base64," "$key"
  magick "$tmp/$key.png" -strip png:- | base64 | tr -d '\n'
  echo "';"
done > js/data/max2.js

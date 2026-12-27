#!/bin/sh
# Из корня проекта. Пара поз на общей сетке, один пиксель текстуры на пиксель игры.
set -eu
for pose in snarl roar; do
  x=21
  if [ "$pose" = roar ]; then x=789; fi
  magick art_refs/MAX-01/giant-pair.png -crop "714x831+${x}+116" +repage \
    -filter Box -resize 265x272! -channel A -threshold 50% +channel \
    +dither -colors 96 -strip "art_refs/MAX-01/$pose.png"
  printf "GS.IMAGE_DATA['max2/%s']='data:image/png;base64," "$pose"
  base64 < "art_refs/MAX-01/$pose.png" | tr -d '\n'
  printf "';\n"
done > js/data/max5-giant.js

# Общая система координат сохраняет точки вращения головы и челюсти.
part() {
  magick art_refs/MAX-01/roar.png \( -size 265x272 xc:none -fill white -draw "polygon $2" \) \
    -compose DstIn -composite -strip "art_refs/MAX-01/$1.png"
  printf "GS.IMAGE_DATA['max2/%s']='data:image/png;base64," "$1"
  base64 < "art_refs/MAX-01/$1.png" | tr -d '\n'
  printf "';\n"
}
{
  part crown '0,0 264,0 264,181 207,174 163,184 146,177 151,145 139,120 127,116 109,130 89,139 84,136 70,148 55,154 0,160'
  part jaw '48,191 52,166 100,151 132,145 137,128 150,126 152,158 130,192 103,218 67,220'
  part paw '62,269 74,230 135,211 171,186 216,164 263,143 248,164 264,166 252,181 264,205 244,195 260,226 238,214 250,250 219,241 228,271 62,271'
} >> js/data/max5-giant.js

# Веко на той же сетке, что и голова. Края проходят по тёмной шерсти.
emit() {
  printf "GS.IMAGE_DATA['max2/%s']='data:image/png;base64," "${2:-$1}"
  base64 < "art_refs/MAX-01/$1.png" | tr -d '\n'
  printf "';\n"
}
{
  magick art_refs/MAX-01/lid-source.png -filter Box -resize 96x72! -alpha set \
    \( -size 96x72 xc:none -fill white -draw 'polygon 19,46 34,33 47,24 64,21 72,32 63,43 50,50 34,50' \) \
    -compose DstIn -composite -strip art_refs/MAX-01/lid.png
  emit lid
  i=0
  for box in 422x376+67+81 437x398+560+59 444x426+1056+38 446x465+45+535 440x485+557+521 467x496+1050+512; do
    magick art_refs/MAX-01/steps-source.png -crop "$box" +repage -filter Box -resize 220x232! \
      -channel A -threshold 50% +channel +dither -colors 128 -strip "art_refs/MAX-01/step$i.png"
    emit "step$i"
    i=$((i+1))
  done
} >> js/data/max5-giant.js

# Продолжение загривка за краем арены при поворотах головы.
{
  magick art_refs/MAX-01/neck-source.png -filter Box -resize 435x284! \
    -crop 350x218+0+5 +repage -channel A -threshold 50% +channel \
    \( -size 350x218 xc:none -fill white -draw 'polygon 218,0 318,0 287,53 324,47 301,81 339,99 306,100 347,137 302,127 338,171 304,157 321,200 283,176 283,206 268,197 200,164 238,148 211,130 231,112 196,91 222,83 207,65 243,42 217,42' \) \
    -compose DstIn -composite -strip art_refs/MAX-01/neck.png
  magick art_refs/MAX-01/crown.png -gravity NorthWest -background none -extent 350x218 \
    art_refs/MAX-01/neck.png -compose Over -composite +dither -colors 128 -strip art_refs/MAX-01/mane.png
  emit mane
} >> js/data/max5-giant.js

# MAX-06. Нос, ухо, шея и дальняя лапа.
{
  magick art_refs/MAX-01/mane.png -crop 36x32+2+114 +repage -strip art_refs/MAX-01/nose.png
  magick art_refs/MAX-01/mane.png \( -size 350x218 xc:none -fill white -draw 'polygon 136,66 146,42 164,24 193,19 211,30 216,59 190,85 154,91 174,72 157,76 163,61' \) \
    -compose DstIn -composite -crop 82x76+135+18 +repage -strip art_refs/MAX-01/ear.png
  magick art_refs/MAX-01/torso-source.png -resize 410x252! -channel A -threshold 50% +channel +dither -colors 96 -strip art_refs/MAX-01/shoulder.png
  magick art_refs/MAX-01/shoulder.png \
    \( -size 410x252 xc:none -fill white -draw 'polygon 330,0 409,0 409,160 337,152 343,128 337,106 355,89 330,72' \) \
    -compose DstIn -composite -strip art_refs/MAX-01/curl.png
  magick art_refs/MAX-01/shoulder.png art_refs/MAX-01/curl.png -compose DstOut -composite -strip art_refs/MAX-01/shoulder.png
  emit ear giant-ear
  for key in nose shoulder curl; do emit "$key"; done
  magick art_refs/MAX-01/{mane,jaw,paw,shoulder,curl,nose,ear,lid}.png -background none -append art_refs/MAX-01/max06-sheet.png
} >> js/data/max5-giant.js

# Одинаковая вспышка на всех слоях, включая полупрозрачные края.
{
  for key in mane jaw paw shoulder curl ear nose lid; do
    magick "art_refs/MAX-01/$key.png" -channel RGB -fill '#fff1cc' -colorize 58% +channel -strip "art_refs/MAX-01/$key-hit.png"
    case "$key" in
      ear) emit ear-hit giant-ear-hit ;;
      *) emit "$key-hit" ;;
    esac
  done
} >> js/data/max5-giant.js

#!/bin/sh
# Buat ulang frame sinema dari video. Pakai: sh scripts/buat-frame.sh video.mp4
set -e
for set in "960 74" "1280 80" "1890 84"; do
  w=${set% *}; q=${set#* }; mkdir -p "assets/sinema/$w"
  # crop=1890:972:0:54 membuang garis hitam video asli; hapus bila videomu tidak punya
  ffmpeg -v error -y -i "$1" -vf "crop=1890:972:0:54,scale=$w:-2:flags=lanczos" -c:v libwebp -quality "$q" "assets/sinema/$w/%03d.webp"
done

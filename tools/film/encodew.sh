#!/bin/bash
# encodew.sh ROOT hd|wa — نسخ المشاركة من النسخة الأصلية
cd $1
case $2 in
hd) ffmpeg -v error -y -i out/master.mp4 -vf "hqdn3d=1.2:1.2:3:3,format=yuv420p" -c:v libx264 -preset medium -crf 23 -maxrate 3M -bufsize 6M -g 50 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart -metadata title="بداية جديدة — نقابتي" out/film-1080.mp4;;
wa) ffmpeg -v error -y -i out/master.mp4 -vf "hqdn3d=1.5:1.5:4:4,scale=720:1280:flags=lanczos,format=yuv420p" -c:v libx264 -preset medium -crf 25 -maxrate 1300k -bufsize 2600k -g 50 -c:a aac -b:a 128k -movflags +faststart out/film-whatsapp.mp4;;
esac; echo ENC $2

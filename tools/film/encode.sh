#!/bin/bash
# encode.sh ROOT — النسخة الأساسية + نسخة واتساب
cd $1; mkdir -p out; C="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
VF="scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int"
ffmpeg -v error -y -framerate 25 -i frames/f/%05d.jpg -i audio/mix.wav -vf "$VF,format=yuv420p" -c:v libx264 -preset ${P:-medium} -crf 20 -maxrate 8M -bufsize 16M -g 50 $C -c:a aac -b:a 256k -movflags +faststart -metadata title="بداية جديدة — نقابتي" out/master.mp4

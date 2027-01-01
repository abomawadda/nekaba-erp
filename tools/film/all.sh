#!/bin/bash
# all.sh ROOT W N — يكمّل أي إطار ناقص (العامل W من N)
S=$1; cd $S; for ((c=$2;c<72;c+=$3)); do a=$((c*100)); b=$((a+100)); [ $b -gt 7160 ] && b=7160; m=0; for ((f=a;f<b;f++)); do [ -f frames/f/$(printf %05d $f).jpg ] || m=1; done; [ $m = 1 ] && node film/shoot.mjs $S frames/f $a $b; done; echo ALLDONE $2

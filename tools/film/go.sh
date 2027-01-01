#!/bin/bash
S=$1; cd $S; python3 film/todo.py $S $2 $3 $4 > work/todo_$2.txt; node film/shoot.mjs $S frames/f list "$(python3 -c "
import sys
print(','.join(str(f) for l in open('work/todo_$2.txt') for f in range(*map(int,l.split()))))")"; echo GODONE $2

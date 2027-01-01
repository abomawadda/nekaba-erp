#!/bin/bash
# يركّب كل لقطة أول ما وشوشها تخلص
cd $1; while true; do TH=1 nice -n 19 work/ve/bin/python film/plates.py $1 2>&1 | grep -v WARN; grep -q '^DONE' work/fa.log && grep -q '^DONE' work/fb.log && { TH=1 nice -n 5 work/ve/bin/python film/plates.py $1 2>&1 | grep -v WARN; echo LOOPDONE; break; }; sleep 20; done

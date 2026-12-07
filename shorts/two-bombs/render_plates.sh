#!/bin/bash
# Render every set once (1440x2560). Office has two light states.
cd "$(dirname "$0")"
for p in "street" "shipyard" "drafting" "station" "office" "office flash" "home" "memorial"; do
  set -- $p; tag=$1${2:+_$2}
  [ -f plates/$tag.png ] && [ "$1" != street ] && continue
  SAMPLES=18 python3 plates.py $1 $2 > /tmp/plate_$tag.log 2>&1 || echo "FAIL $tag"
done
touch plates/ALLDONE

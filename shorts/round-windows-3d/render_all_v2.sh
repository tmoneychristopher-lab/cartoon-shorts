#!/bin/bash
# Render every reference-style scene in order into /tmp/fv2/<scene>/
cd "$(dirname "$0")"
for sc in sky airport map hangar tank desk cabin sunset; do
  mkdir -p /tmp/fv2/$sc
  if [ -f /tmp/fv2/$sc/.done ]; then continue; fi
  python3 scenes_v2.py render $sc /tmp/fv2/$sc > /tmp/fv2/$sc.log 2>&1 && touch /tmp/fv2/$sc/.done
done
touch /tmp/fv2/ALLDONE

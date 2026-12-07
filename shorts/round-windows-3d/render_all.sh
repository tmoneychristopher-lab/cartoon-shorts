#!/bin/bash
# Render every 3D scene in order into /tmp/frames3d/<scene>/
cd "$(dirname "$0")"
for sc in sky airport map hangar tank desk cabin sunset; do
  mkdir -p /tmp/frames3d/$sc
  if [ -f /tmp/frames3d/$sc/.done ]; then continue; fi
  python3 scenes3d.py render $sc /tmp/frames3d/$sc > /tmp/frames3d/$sc.log 2>&1 && touch /tmp/frames3d/$sc/.done
done
touch /tmp/frames3d/ALLDONE

#!/bin/bash
# Rebuilds the site into ./out from ./src. Needs python3 + playwright (pip install playwright; playwright install chromium).
cd "$(dirname "$0")" && python3 build.py || exit 1
pkill -f "http.server 8765" 2>/dev/null; sleep .3
nohup python3 -m http.server 8765 --directory "$(pwd)/out" >/dev/null 2>&1 &
sleep 1; python3 prerender.py

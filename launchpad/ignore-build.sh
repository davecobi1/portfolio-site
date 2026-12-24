#!/bin/bash
# Netlify runs this before each build of the Launchpad site (base directory: launchpad).
# Exit 0 skips the build, exit 1 builds. Each live deploy costs 15 of the team's 300 monthly
# credits, so only a commit whose message contains [deploy] goes live (weekly releases).
# Other pushes still rebuild the Android app on GitHub, which costs no Netlify credits.
if git log -1 --pretty=%B | grep -qF '[deploy]'; then
  exit 1
fi
exit 0

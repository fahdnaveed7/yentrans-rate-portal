#!/usr/bin/env bash
# Rebuild and publish the portal to GitHub Pages.
# NOTE: rate DATA is read live from Supabase — you only need this when the
# CODE/UI changes. New rates loaded into Supabase appear automatically.
set -e
cd "$(dirname "$0")/.."
npm run build
cd dist
touch .nojekyll
rm -rf .git
git init -b gh-pages -q
git add -A
git -c user.name="YML" -c user.email="ops@yentransmaritime.com" commit -qm "deploy"
git push -f https://github.com/fahdnaveed7/yentrans-rate-portal.git gh-pages
echo "Deployed → https://fahdnaveed7.github.io/yentrans-rate-portal/"

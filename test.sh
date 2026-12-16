#!/bin/bash

set -eu

# https://github.com/gjtorikian/html-proofer/blob/master/bin/htmlproofer
# npmjs.com is behind a Cloudflare JS challenge, so every link there
# 403s for htmlproofer even though the pages are fine in a browser.
bundle exec htmlproofer \
  public \
  --ignore-files /mmt/site/,/.git/ \
  --ignore-urls "/www.npmjs.com/" \
  --only-4xx \
  --ignore-status-codes 400,401

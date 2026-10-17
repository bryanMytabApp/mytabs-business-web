#!/bin/bash
# Allow keeptabs.app/tickets/* to be framed by mytabs.app (ticket checkout
# popup) while every other keeptabs.app path keeps X-Frame-Options: DENY.
#
# What it does on distribution E1WB9UQAAX3TCW (keeptabs.app / www.keeptabs.app):
#   1. CloudFront Function  keeptabs-tickets-spa-rewrite  (rewrites URI -> /index.html)
#   2. Response headers policy  mytabs-business-web-us-east-1-tickets-embed-headers
#      (HSTS, nosniff, referrer-policy, CSP frame-ancestors; NO X-Frame-Options)
#   3. New cache behavior  /tickets/*  using (1) + (2); default behavior untouched.
#
# Usage:
#   ./apply.sh            dry run: read-only, prints the behavior it would add
#   ./apply.sh --apply    creates/updates the resources and the distribution
#
# Idempotent: re-running reuses the existing function/policy and replaces the
# /tickets/* behavior in place.
set -euo pipefail
export AWS_PAGER=""

CLOUDFRONT_ID="E1WB9UQAAX3TCW"
FUNCTION_NAME="keeptabs-tickets-spa-rewrite"
POLICY_NAME="mytabs-business-web-us-east-1-tickets-embed-headers"
CACHING_OPTIMIZED_ID="658327ea-f89d-4fab-a63d-7e88639e58f6"  # AWS managed
DIR="$(cd "$(dirname "$0")" && pwd)"
APPLY=0
[ "${1:-}" == "--apply" ] && APPLY=1

TMP="$(mktemp -d -t cf-tickets.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT

# --- 1. CloudFront Function -------------------------------------------------
FUNCTION_ARN=$(aws cloudfront list-functions --stage LIVE --output json \
  --query "FunctionList.Items[?Name=='$FUNCTION_NAME'].FunctionMetadata.FunctionARN | [0]" | tr -d '"')
if [ "$FUNCTION_ARN" == "null" ] || [ -z "$FUNCTION_ARN" ]; then
  if [ "$APPLY" == "1" ]; then
    ETAG=$(aws cloudfront create-function --name "$FUNCTION_NAME" \
      --function-config 'Comment="keeptabs.app /tickets/* -> /index.html",Runtime=cloudfront-js-2.0' \
      --function-code "fileb://$DIR/tickets-spa-rewrite.js" \
      --query ETag --output text)
    FUNCTION_ARN=$(aws cloudfront publish-function --name "$FUNCTION_NAME" --if-match "$ETAG" \
      --query FunctionSummary.FunctionMetadata.FunctionARN --output text)
    echo "Created + published function: $FUNCTION_ARN"
  else
    FUNCTION_ARN="arn:aws:cloudfront::<account>:function/$FUNCTION_NAME"
    echo "[dry run] would create + publish function $FUNCTION_NAME"
  fi
else
  echo "Function exists: $FUNCTION_ARN"
fi

# --- 2. Response headers policy ---------------------------------------------
POLICY_ID=$(aws cloudfront list-response-headers-policies --type custom --output json \
  --query "ResponseHeadersPolicyList.Items[?ResponseHeadersPolicy.ResponseHeadersPolicyConfig.Name=='$POLICY_NAME'].ResponseHeadersPolicy.Id | [0]" | tr -d '"')
if [ "$POLICY_ID" == "null" ] || [ -z "$POLICY_ID" ]; then
  if [ "$APPLY" == "1" ]; then
    POLICY_ID=$(aws cloudfront create-response-headers-policy \
      --response-headers-policy-config "file://$DIR/tickets-embed-headers-policy.json" \
      --query ResponseHeadersPolicy.Id --output text)
    echo "Created response headers policy: $POLICY_ID"
  else
    POLICY_ID="<new-policy-id>"
    echo "[dry run] would create response headers policy $POLICY_NAME"
  fi
else
  echo "Response headers policy exists: $POLICY_ID"
fi

# --- 3. /tickets/* cache behavior -------------------------------------------
aws cloudfront get-distribution-config --id "$CLOUDFRONT_ID" --output json > "$TMP/dist.json"
ETAG=$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['ETag'])" "$TMP/dist.json")

FUNCTION_ARN="$FUNCTION_ARN" POLICY_ID="$POLICY_ID" CACHE_POLICY="$CACHING_OPTIMIZED_ID" \
python3 - "$TMP/dist.json" "$TMP/patched.json" "$TMP/behavior.json" <<'PY'
import json, os, sys
src, patched, behavior_out = sys.argv[1:4]
cfg = json.load(open(src))["DistributionConfig"]
origin = cfg["DefaultCacheBehavior"]["TargetOriginId"]
behavior = {
  "PathPattern": "/tickets/*",
  "TargetOriginId": origin,
  "TrustedSigners": {"Enabled": False, "Quantity": 0},
  "TrustedKeyGroups": {"Enabled": False, "Quantity": 0},
  "ViewerProtocolPolicy": "redirect-to-https",
  "AllowedMethods": {"Quantity": 2, "Items": ["HEAD", "GET"],
                     "CachedMethods": {"Quantity": 2, "Items": ["HEAD", "GET"]}},
  "SmoothStreaming": False,
  "Compress": True,
  "LambdaFunctionAssociations": {"Quantity": 0},
  "FunctionAssociations": {"Quantity": 1, "Items": [
      {"FunctionARN": os.environ["FUNCTION_ARN"], "EventType": "viewer-request"}]},
  "FieldLevelEncryptionId": "",
  "CachePolicyId": os.environ["CACHE_POLICY"],
  "ResponseHeadersPolicyId": os.environ["POLICY_ID"],
}
cb = cfg.setdefault("CacheBehaviors", {"Quantity": 0})
items = [b for b in cb.get("Items", []) if b["PathPattern"] != "/tickets/*"]
items.insert(0, behavior)
cfg["CacheBehaviors"] = {"Quantity": len(items), "Items": items}
json.dump(cfg, open(patched, "w"))
json.dump(behavior, open(behavior_out, "w"), indent=2)
PY

echo "Behavior to add/replace on $CLOUDFRONT_ID:"
cat "$TMP/behavior.json"; echo

if [ "$APPLY" == "1" ]; then
  aws cloudfront update-distribution --id "$CLOUDFRONT_ID" \
    --distribution-config "file://$TMP/patched.json" --if-match "$ETAG" \
    --query 'Distribution.Status' --output text
  echo "Waiting for deployment (several minutes)..."
  aws cloudfront wait distribution-deployed --id "$CLOUDFRONT_ID"
  aws cloudfront create-invalidation --distribution-id "$CLOUDFRONT_ID" --paths "/tickets/*" \
    --query 'Invalidation.Id' --output text
  echo "Done. Verify with the curl checks in README.md."
else
  echo "[dry run] nothing changed. Re-run with --apply to make these changes."
fi

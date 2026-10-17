# keeptabs.app `/tickets/*` framing for the mytabs.app checkout popup

**Not applied yet.** Nothing in AWS has been changed.

## Where `X-Frame-Options: DENY` comes from

The header is set by the CloudFront response headers policy
`mytabs-business-web-us-east-1-security-headers` (`91c7aa74-6145-44c2-9771-d81daf738196`),
which is attached to the **default** cache behavior of distribution
**E1WB9UQAAX3TCW** (keeptabs.app, www.keeptabs.app; origin S3 `mytabs-business-web-prod`).
`deploy-to-keeptabs.sh` step 4c creates and attaches that policy, and
`client/serverless.yml` (`SecurityHeadersPolicy`) records the same setup.

## Why a cache behavior alone is not enough

SPA deep links such as `/tickets/abc` don't exist as S3 objects. They are served
through the custom error responses (403/404 → `/index.html`, `x-cache: Error from cloudfront`).
CloudFront fetches that error page through the **default** behavior, so it gets
the default behavior's headers. The live `/e/*` and `/o/*` behaviors show this:
neither has a response headers policy attached, yet `curl -sI https://keeptabs.app/e/zzz`
still returns `x-frame-options: DENY`. That's why the new `/tickets/*` behavior
also runs a CloudFront Function that rewrites the URI to `/index.html`, so the
request never goes through the error path.

## The change

| Path | Response headers |
|---|---|
| `/tickets/*` (new behavior) | HSTS, nosniff, referrer-policy, `Content-Security-Policy: frame-ancestors https://mytabs.app https://www.mytabs.app`, **no** X-Frame-Options |
| everything else (default, `/e/*`, `/o/*`) | unchanged: `X-Frame-Options: DENY` |

Files:
- `tickets-spa-rewrite.js`: viewer-request CloudFront Function
- `tickets-embed-headers-policy.json`: response headers policy config
- `apply.sh`: idempotent; it does a read-only dry run unless you pass `--apply`
- `client/serverless.yml`: the same resources, recorded in IaC (the live distribution has
  already drifted from this file, e.g. `/e/*` and `/o/*`, so `apply.sh` is the real path)

Static assets (`/static/*`, etc.) stay on the default behavior and keep DENY.
That's fine because X-Frame-Options only affects the framed document.
`/tickets/success` and `/tickets/cancel` become frameable too. `/my-tickets` does
not, because it doesn't match `/tickets/*`.

## Apply

```bash
cd mytabs-client-web/scripts/cloudfront/tickets-framing
./apply.sh            # dry run
./apply.sh --apply    # create function + policy, add behavior, wait, invalidate /tickets/*
```

The equivalent raw CLI steps:

```bash
aws cloudfront create-function --name keeptabs-tickets-spa-rewrite \
  --function-config 'Comment="keeptabs.app /tickets/* -> /index.html",Runtime=cloudfront-js-2.0' \
  --function-code fileb://tickets-spa-rewrite.js            # note ETag
aws cloudfront publish-function --name keeptabs-tickets-spa-rewrite --if-match <ETag>   # note FunctionARN
aws cloudfront create-response-headers-policy \
  --response-headers-policy-config file://tickets-embed-headers-policy.json            # note Id
aws cloudfront get-distribution-config --id E1WB9UQAAX3TCW > dist.json                  # note ETag
# edit DistributionConfig: prepend a CacheBehaviors item for /tickets/* with
#   TargetOriginId mytabs-business-web-prod, redirect-to-https, GET/HEAD, Compress true,
#   CachePolicyId 658327ea-f89d-4fab-a63d-7e88639e58f6 (CachingOptimized),
#   ResponseHeadersPolicyId <Id>, FunctionAssociations viewer-request <FunctionARN>
aws cloudfront update-distribution --id E1WB9UQAAX3TCW \
  --distribution-config file://patched.json --if-match <ETag>
aws cloudfront wait distribution-deployed --id E1WB9UQAAX3TCW
aws cloudfront create-invalidation --distribution-id E1WB9UQAAX3TCW --paths "/tickets/*"
```

Rollback: remove the `/tickets/*` item from `CacheBehaviors` and run `update-distribution` again.

## Verify

```bash
# tickets: CSP frame-ancestors present, X-Frame-Options absent, 200 not "Error from cloudfront"
curl -sI "https://keeptabs.app/tickets/x?embed=1" | grep -iE '^HTTP|x-frame-options|content-security-policy|x-cache'
# everything else still DENY
for p in / /login /admin /static/js/x.js /e/zzz; do echo "$p"; curl -sI "https://keeptabs.app$p" | grep -i x-frame-options; done
```

Expected for `/tickets/x`: `content-security-policy: frame-ancestors https://mytabs.app https://www.mytabs.app`,
no `x-frame-options` line, and `x-cache: Miss|Hit from cloudfront`. Every other path should print `x-frame-options: DENY`.

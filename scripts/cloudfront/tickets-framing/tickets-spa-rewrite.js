// CloudFront Function (viewer-request, cloudfront-js-2.0) for the /tickets/*
// behavior on keeptabs.app. Serves the SPA shell directly instead of relying
// on the distribution's 403/404 -> /index.html custom error responses: error
// pages are fetched through the DEFAULT behavior and pick up its response
// headers policy (X-Frame-Options: DENY), which would defeat the embeddable
// headers policy attached to /tickets/*.
function handler(event) {
  var request = event.request;
  request.uri = '/index.html';
  return request;
}

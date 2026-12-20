# Service request photos

## Integration in the current receiver

Use the **D On Groups Backend** project supplied by the owner. Its verified active B2 deployment URL matches `endpoint` in `service-config.js`. The owner initially supplied a different legacy hosted-form project; its prepared photo file was not deployed and must not be used as the production receiver.

The current receiver's `Code.gs` has only this routing branch added at the beginning of its existing `doPost(e)`:

```js
var photoResult = routeServiceRequestPhotos(e);
if (photoResult) return photoResult;
```

The existing `doGet()` also accepts an optional event parameter and calls `routeServiceRequestPhotoGet(e)` first for `action=servicePhotoCapabilities`. Its default health response is unchanged. All other original functions, including Sheets, email and warranty expiration handling, remain unchanged. `RequestPhotos.gs` is a new helper file and has **no second doPost**.

## Deployment state

The verified B2 endpoint was updated to **version 5**, keeping its original URL/access settings. `setupServiceRequestPhotos` completed. A browser integration probe uploaded four generated images, successfully read the replies across origins, and retried without creating duplicate files. No ordinary form requests or notification emails were sent. The pending frontend config enables photos after this verification.

## Deployment sequence

1. Run `setupServiceRequestPhotos` as the project owner. It creates the private upload folder and stores `SERVICE_REQUEST_PHOTO_FOLDER_ID`. If Google requests Drive access, the owner must review the new authorization before continuing.
2. Update the existing B2 deployment to a new version. Keep the URL, execute-as and access settings unchanged.
3. Verify a generated JPEG upload returns readable JSON with `ok: true`, the same reference and one private Drive URL per image. Do not call the ordinary form route for tests (it sends real email).
4. Set `photosEnabled: true` only after live verification, then publish the frontend. `photoUploadEndpoint` equals the existing form endpoint, and the action field routes photo requests separately.

## Behavior

- Optional groups: model/serial (2 photos), symptom (2 photos).
- Camera or gallery; normalization to JPEG removes original metadata. Maximum edge 1,600 px and maximum 750,000 bytes per image.
- Requests without photos retain their existing transport and fields.
- Photos must be acknowledged before the main form is sent. On failure, text, location and images remain available. Selected images are never silently dropped.
- Labeled Drive URLs are appended to the existing `detail` field so the current sheet and notification email carry them without new columns.
- The root folder is private in the deployment owner's Drive. Each request reference has its own subfolder. No public link sharing is enabled. With the owner's explicit confirmation, admin@dongroups.com now has Viewer access on the root folder, inherited by existing request images and future uploads. Verified on an existing customer request image; general access remains Restricted.
- Unchanged retries retain photo IDs/reference and reuse uploaded files. Changed photos or request contents receive a new reference.
- Smoke tests use generated images only, without customer data, form records or notification emails.

Official references: [Content Service redirects](https://developers.google.com/apps-script/guides/content#redirects), [Drive folders](https://developers.google.com/apps-script/reference/drive/folder).

## Mobile PDF

The mobile summary generates an A4 PDF locally via request-pdf.js; it does not depend on window.print(), which embedded browsers may ignore. Thai text and selected images are drawn into page images and embedded in the PDF, without sending the document to another service. The generated PDF offers an explicit download and, when supported, a file-share button. LINE/webview users receive an explicit download control rather than an automatic download. Desktop native printing remains available.

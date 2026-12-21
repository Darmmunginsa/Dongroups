# Service request photos

## Integration in the current receiver

Use the **D On Groups Backend** project supplied by the owner. Its verified active B2 deployment URL matches `endpoint` in `service-config.js`. The owner initially supplied a different legacy hosted-form project; its prepared photo file was not deployed and must not be used as the production receiver.

The current receiver's `Code.gs` has only this routing branch added at the beginning of its existing `doPost(e)`:

```js
var photoResult = routeServiceRequestPhotos(e);
if (photoResult) return photoResult;
```

The existing `doGet()` also accepts an optional event parameter and calls `routeServiceRequestPhotoGet(e)` first for `action=servicePhotoCapabilities`. It also routes serviceRequestPDFGet to the temporary PDF helper. Its default health response is unchanged. Sheets and warranty expiration handling remain unchanged. The sendNotification function now calls buildServiceNotification and passes its plain body, htmlBody and private CID image blobs to the same GmailApp.sendEmail recipient. The photo router delegates only serviceRequestPDF to RequestPDF.gs before its existing photo branch. `RequestPhotos.gs` is a new helper file and has **no second doPost**.

## Deployment state

The verified B2 endpoint was updated to **version 7**, keeping its original URL/access settings. `setupServiceRequestPhotos` completed. A browser integration probe uploaded four generated images, successfully read the replies across origins, and retried without creating duplicate files. No ordinary form requests or notification emails were sent. The pending frontend config enables photos after this verification.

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

## Mobile PDF and LINE handoff

- Mobile PDFs are generated locally by request-pdf.js. Desktop native printing remains available.
- LINE and embedded browsers get inline image previews of all generated PDF pages. They are not offered a blob download as the primary action.
- The PDF button uploads only the generated PDF to the same existing receiver using action serviceRequestPDF, after a read-only capability check. It does not resubmit the form or send another notification email.
- RequestPDF.gs stores temporary PDFs in a separate private Drive folder. No public Drive sharing is enabled. A random bearer token authorizes retrieval for 24 hours; knowing a request reference or file ID does not authorize retrieval.
- The customer-facing link is request-download.html?openExternalBrowser=1#token=... . The token is kept out of the static host's request query. The download page has no analytics, requests no-store, sends no Referrer, and is marked noindex. Anyone holding a valid bearer link can retrieve that PDF until expiry; the UI explicitly explains this.
- LINE's documented external-browser parameter opens the same document in Chrome/Safari. If LINE retains the link in-app, the page explains how to use its Open in browser menu. No form data must be entered again.
- The external page retrieves the exact PDF bytes via serviceRequestPDFGet and offers explicit download/open/share actions. These depend on the capabilities of the actual external browser.
- Expired tokens never return bytes. With explicit owner confirmation, a daily Head trigger runs cleanupServiceRequestPDFs and moves only expired temporary PDFs to recoverable Drive Trash. Original photos, sheet records and warranty data are unaffected.
- Setup function setupServiceRequestPDFs created the private temporary folder. Daily cleanup trigger was verified alongside the unchanged warranty trigger. B2 version 6 retains the original endpoint and access settings.
- A live QA probe uploaded a generated two-page PDF and retrieved byte-identical data from a fresh browser profile. No normal form record or email was created. Real LINE device behavior still needs device validation after frontend publication.

Manual integration probe: node tools/verify-request-pdf.cjs --live . Use only generated QA PDFs. This creates one private temporary file for automatic expiry cleanup.

Official external-browser behavior: https://developers.line.biz/en/docs/messaging-api/using-line-url-scheme/

## Inline notification images and PDF content

RequestNotification.gs builds HTML notification emails with CID images read only from the matching request-reference folder. It verifies photo IDs, stored reference/group metadata, JPEG MIME type and size before embedding. It never reads an arbitrary user-supplied Drive file or enables public sharing. If an image cannot be read, that image retains an original-link fallback and the rest of the notification remains available. All user text is HTML-escaped.

The existing sendNotification(data) body is now:

```js
const message=buildServiceNotification(data);
GmailApp.sendEmail(NOTIFY_EMAIL,message.subject,message.body,message.options);
```

B2 version 7 was deployed with the same URL and access settings. The rest of Code.gs was compared against its prior content and remains unchanged. A temporary no-send verification function read all four generated QA images from the real private Drive folder and confirmed four CID blobs; that verification function was removed before deployment. No test email was sent. Existing emails are unchanged; new notifications use the HTML/CID layout.

New PDFs omit only the generated trailing photo-link block while retaining all embedded photos and user-entered detail/links. The original backend payload and Sheet links remain unchanged. Previously saved PDFs remain the files that were originally generated.

Google inlineImages reference: https://developers.google.com/apps-script/reference/gmail/gmail-app

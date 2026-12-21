# MOBILE AI VISION V1.0

Mobile-first web/PWA prototype. Object detection runs locally in the browser using TensorFlow.js + COCO-SSD. No image is uploaded to an AI server by this app.

## Run locally
1. Extract the ZIP.
2. Start a local web server in this folder (camera access requires HTTPS or localhost).
3. Open the shown localhost URL in Chrome, Safari, or another modern browser.
4. Allow camera permission, then tap **เปิดกล้อง** or choose an image.

Example with Python:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000`.

## Important
- First launch needs internet access to download TensorFlow.js and the COCO-SSD model from jsDelivr.
- After the model is loaded, inference runs on the device. This V1 is not yet a fully offline bundled model.
- Camera support depends on browser permissions and secure context. For remote hosting, use HTTPS.
- iOS PWA installation: open the HTTPS site in Safari, Share, then Add to Home Screen.
- Android: open the HTTPS site in Chrome and use Install app / Add to Home screen.
- Native APK/IPA packaging with Capacitor is planned for a later phase.

## V1 scope
- Camera preview (rear camera preferred)
- Image upload
- On-device object detection
- Bounding boxes, labels, confidence scores
- Basic PWA shell caching

## Next roadmap
V1.1: continuous live detection and performance controls.
V1.2: detection history and local IndexedDB storage.
V2: tracking, people counting, video analysis.
V3: multiple AI models and configurable detection tasks.
V4: Capacitor Android/iOS packaging, device testing, accessibility and privacy review.
V5: final project documentation, evaluation and deployment.

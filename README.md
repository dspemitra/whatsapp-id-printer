# WhatsApp ID Printer — ID A4 Print Studio

A mobile-friendly browser app for cropping ID cards and preparing exact-size A4 print PDFs.

## Included features
- Upload multiple JPG, PNG, WEBP images and PDF documents.
- Password prompt for password-protected PDFs (supported PDF encryption only).
- Paste an image using Ctrl+V or the Paste image button.
- OpenCV.js automatic card-corner detection and perspective correction. OpenCV is loaded from the official OpenCV CDN when Auto Detect is used; no API key or paid AI service is required.
- Manual crop controls if automatic detection cannot find all four card edges.
- ID card print size: 85.6 × 54 mm. No passport-photo presets.
- Multiple cards, copies, A4 portrait/landscape, margin and gap settings.
- Export a print-ready PDF. Print at Actual size / 100% (disable Fit to page).

## Run locally
1. Install Node.js 18 or newer.
2. Open this project folder in a terminal.
3. Run `npm install`.
4. Run `npm run dev`.

## Deploy to GitHub + Vercel
1. Extract this ZIP. Upload the **contents inside the folder** to the root of your GitHub repository. The repository root must contain `index.html`, `package.json`, `vercel.json`, and the `src` folder. Do not upload only the ZIP file.
2. In Vercel, import the same GitHub repository.
3. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`. Root directory: `./`.
4. Deploy. No environment variables or backend are needed.

## Privacy and limitations
- Your selected images and PDFs are processed locally in the browser; this app does not send them to a server.
- OpenCV.js downloads from `https://docs.opencv.org/4.x/opencv.js` only when you click Auto Detect, so internet access is needed for automatic detection.
- This is free computer-vision edge detection, not a generative/cloud AI model. Results depend on image clarity, contrast, lighting and visible card edges. Always inspect the preview and use manual crop if needed.
- PDF files with unsupported encryption or damaged data may not open.

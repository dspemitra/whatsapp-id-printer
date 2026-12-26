# ID A4 Print Studio

A browser-based Aadhaar-style ID card crop and A4 print layout tool.

## Features
- Upload JPG, PNG, WEBP and PDF files.
- Password-protected PDFs prompt for their password in the browser.
- Paste images from clipboard with Ctrl+V or the Paste button.
- **AI Auto Detect ID** uses OpenCV computer vision in the browser to find the card's four corners and correct perspective.
- Manual crop sliders are available when automatic detection cannot identify the card.
- ID card output size: 85.6 × 54 mm.
- Arrange multiple ID cards on A4 portrait or landscape pages.
- Download a print-ready PDF.
- Responsive interface for desktop and mobile.

## Run locally
1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm run dev` and open the shown local URL.

## Deploy to GitHub + Vercel
1. Create a GitHub repository and upload the contents of this folder.
2. In Vercel choose **Add New → Project**, import the GitHub repository.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
4. Deploy. No environment variables or backend/database are required.

## Privacy and limitations
- Selected files are processed in the browser; this app does not upload documents to your server.
- OpenCV.js is loaded from the OpenCV CDN when Auto Detect is first used, so internet access is needed for that feature.
- Auto detection is computer vision, not a cloud AI service. It works best when all four card edges are visible, the card is reasonably flat, and the background contrasts with the card. Review the crop before printing.
- For password-protected PDFs, enter the password in the browser prompt. Unsupported encryption or damaged PDFs may fail to open.
- Print the exported PDF at **Actual size / 100%** and turn off “Fit to page”.

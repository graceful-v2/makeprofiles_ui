# Cinematic landing page

The public landing page is lazy loaded from the existing Angular router. It uses the existing career, login and registration routes. Selecting a design saves its name in the existing guest draft in session storage. Signed-in candidates can continue that draft in the workspace.

## Review images

The before images show the public site in Chromium desktop and WebKit iPhone 13 emulation. The after images show the local production build in Chromium desktop and mobile viewports. These are browser captures, not physical-device photographs.

![Before desktop](before-desktop.webp)
![After desktop](after-desktop.webp)
![Before mobile](before-mobile.webp)
![After mobile](after-mobile.webp)

## Artwork and rendering

Original artwork was generated for this project using the built-in image generation tool. Optimized WebP files live in `src/assets/cinematic`.

The hero prompt described a cinematic dark navy and teal glass business district, a pearl-white robot with a cyan visor, a resume, glass job cards and career bubbles. The resume illustration prompt described a floating A4 document and glass career symbols in a midnight studio. The interview illustration prompt described the friendly robot beside a glass interview panel in a sunlit office.

The hero uses a rendered illustration with subtle pointer parallax. The final scene uses a separately lazy-loaded, articulated Three.js robot with a waving arm, blinking eyes and pointer response. It pauses outside the viewport and while the tab is hidden. The illustration remains available if WebGL cannot initialize. Reduced-motion preferences disable decorative animation.

## Verification

Run `npx ng build --configuration production` and `npx ng test --watch=false --browsers=ChromeHeadless --include=src/app/layout/cinematic-landing/cinematic-landing.component.spec.ts`.

The local browser check covered Chromium and WebKit at widths 320, 360, 375, 390, 393, 414, 430, 768, 820, 1024, 1280, 1366, 1440, 1536 and 1920. It checked overflow, hero image decoding, upload and template dialogs, guest template selection, browser back navigation and the 3D scene. External requests were blocked in these tests. Real devices and live authenticated transactions require separate verification.

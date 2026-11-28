# Expire Ping Food

"Build a clean, modern smart-fridge inventory web app called 'ExpiryPing' to reduce household food waste. Include: 1. A top dashboard showing total items tracked, items expiring soon (in red/yellow), and estimated SGD saved + CO2 reduced. 2. An 'Add Groceries' section with a button to upload/capture a receipt, food photo, or product expiry label. Include a mode selector where users can choose or combine: 'Estimate from Purchase Date' (for fresh/cooked food without labels) and 'Read Printed Expiry Label' (for packaged goods). Once uploaded, display a preview of the scanned image alongside an editable 'Pending Verification' table showing extracted items, source tag ('Purchase Date' or 'Printed Label'), purchase date, and estimated/extracted expiry date, plus a 'Simulate Fridge Button Press' button that confirms adding these items to the fridge. 3. A 'My Fridge Inventory' list displaying item name, category, tracking source badge ('From Receipt' vs. 'From Label'), purchase date, days left until expiry (color-coded green, yellow, red), a 'Consumed' button, and a 'Share with Neighbor' button (with a toggle for Community Sharing board). 4. An 'AI Rescue Recipes' section that generates 2 quick 15-minute recipes using the items expiring in less than 2 days. 5. Expose a simple webhook or API endpoint /api/fridge-event that accepts a POST request to trigger adding pending items or toggling an expiry alert status."

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://expire-ping-food.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6e7ca47f-b852-469c-b02f-ba548b0b73fa).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

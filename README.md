<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/4477bdd8-82e7-4dfb-bce1-4813e71ae01a

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

---

## Ghi chú bản sao lưu GitHub (16/12/2026)

Dự án được chuyển từ Google AI Studio sang repo private này để chỉnh sửa lâu dài.

- **Logo VNPT** đã nhúng trực tiếp vào code tại `src/assets/logo.ts` (data URI), dùng ở màn hình đăng nhập, thanh điều hướng, đầu trang báo cáo in và favicon trong `index.html`. File PNG gốc không nằm trong repo.
- Ảnh `public/assets/aistudio/image_06ee645b.png` (không được dùng trong code) được lưu dạng mã hóa tại `public/assets/aistudio/image_06ee645b.png.b64`. Khôi phục bằng: `base64 -d image_06ee645b.png.b64 > image_06ee645b.png`
- **Backend**: Cloudflare Worker tại `cloudflare/worker.js` + schema D1 tại `cloudflare/schema.sql`. Địa chỉ Worker và mật khẩu truy cập cấu hình trong `src/config/d1Config.ts` (hoặc biến môi trường `VITE_D1_WORKER_URL` / `VITE_D1_WORKER_PASSWORD` khi deploy).
- **Chạy thử**: `bun install` rồi `bun run dev`. **Dựng bản phát hành**: `bun run build`. **Kiểm tra lỗi code**: `bun run lint`.

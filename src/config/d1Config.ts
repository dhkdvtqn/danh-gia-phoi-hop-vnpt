/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * ============================================================================
 * CẤU HÌNH KẾT NỐI CƠ SỞ DỮ LIỆU CLOUDFLARE D1 & WORKER API
 * ============================================================================
 *
 * D1_WORKER_URL: Địa chỉ URL Cloudflare Worker thực tế được cấp khi Deploy.
 * Định dạng chuẩn: https://<tên-worker>.<subdomain-cloudflare>.workers.dev
 *
 * Xác thực: không còn khóa/mật khẩu dùng chung của Worker. Người dùng đăng
 * nhập bằng tài khoản cá nhân, Worker cấp JWT và giao diện gửi kèm header
 * "Authorization: Bearer <token>" cho các API cần đăng nhập.
 */

// Địa chỉ URL Cloudflare Worker API
export const D1_WORKER_URL = (
  (import.meta.env?.VITE_D1_WORKER_URL as string) ||
  'https://vnpt-eval-api.tuanha-qnh.workers.dev'
).trim();

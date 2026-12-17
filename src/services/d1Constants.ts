/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const D1_SQL_SCHEMA = `-- =========================================================================
-- HỆ THỐNG ĐÁNH GIÁ CÔNG TÁC PHỐI HỢP ĐƠN VỊ - VNPT
-- Cloudflare D1 SQL Schema (Đầy đủ 8 Bảng & Ràng buộc toàn vẹn)
-- =========================================================================

-- 1. Bảng Khai Báo Đơn Vị (Hierarchical Units)
CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  parent_id TEXT,
  level INTEGER DEFAULT 1,
  status TEXT DEFAULT 'ACTIVE',
  created_at TEXT NOT NULL,
  FOREIGN KEY (parent_id) REFERENCES units(id) ON DELETE SET NULL
);

-- 2. Bảng Người Dùng & Phân Quyền (Users & Authentication)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  hrm_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'USER', -- 'ADMIN' | 'USER'
  must_change_password INTEGER DEFAULT 1, -- 1: bắt buộc đổi mật khẩu lần đầu
  can_view_reports INTEGER DEFAULT 0, -- 1: được quyền xem báo cáo thống kê
  avatar_url TEXT,
  status TEXT DEFAULT 'ACTIVE',
  created_at TEXT NOT NULL,
  last_login_at TEXT,
  FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE RESTRICT
);

-- 3. Bảng Chu Kỳ / Đợt Đánh Giá (Evaluation Campaigns)
CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  period_type TEXT NOT NULL, -- 'MONTH' | 'QUARTER' | 'YEAR'
  period_value TEXT NOT NULL, -- '2026-03' | 'Q1-2026'
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  is_locked INTEGER DEFAULT 0, -- 0: Mở đánh giá, 1: Khóa (chỉ Admin mở lại được)
  description TEXT,
  created_at TEXT NOT NULL
);

-- 4. Bảng Bộ Tiêu Chí Đánh Giá (Coordination Criteria)
CREATE TABLE IF NOT EXISTS criteria (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  weight REAL DEFAULT 1.0,
  min_score INTEGER DEFAULT 1,
  max_score INTEGER DEFAULT 10,
  order_index INTEGER DEFAULT 1
);

-- 5. Bảng Đơn Vị Được Đưa Vào Đánh Giá (Target Units)
CREATE TABLE IF NOT EXISTS campaign_target_units (
  campaign_id TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  PRIMARY KEY (campaign_id, unit_id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS campaign_evaluating_units (
  campaign_id TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  PRIMARY KEY (campaign_id, unit_id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE CASCADE
);

-- 6b. Bảng Tiêu Chí / Câu Hỏi Của Đợt Đánh Giá (Campaign Criteria)
CREATE TABLE IF NOT EXISTS campaign_criteria (
  campaign_id TEXT NOT NULL,
  criterion_id TEXT NOT NULL,
  PRIMARY KEY (campaign_id, criterion_id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (criterion_id) REFERENCES criteria(id) ON DELETE CASCADE
);


-- 7. Bảng User Được Phép Tham Gia Đánh Giá (Assigned Evaluators - Kéo Thả Phân Quyền)
CREATE TABLE IF NOT EXISTS campaign_evaluators (
  campaign_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  assigned_at TEXT NOT NULL,
  PRIMARY KEY (campaign_id, user_id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE CASCADE
);

-- 8. Bảng Dữ Liệu Kết Quả Đánh Giá (Evaluation Submissions)
CREATE TABLE IF NOT EXISTS evaluations (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  evaluator_id TEXT NOT NULL,
  evaluator_unit_id TEXT NOT NULL,
  target_unit_id TEXT NOT NULL,
  scores_json TEXT NOT NULL, -- Chứa điểm từ 1-10 và lý do (>= 50 ký tự nếu điểm <= 6)
  average_score REAL NOT NULL, -- Điểm trung bình cộng các tiêu chí
  status TEXT DEFAULT 'SUBMITTED', -- 'DRAFT' | 'SUBMITTED'
  submitted_at TEXT,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (evaluator_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (target_unit_id) REFERENCES units(id) ON DELETE CASCADE
);

-- 9. Bảng Cấu Hình Hệ Thống Chung
CREATE TABLE IF NOT EXISTS app_config (
  config_key TEXT PRIMARY KEY,
  config_value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- =========================================================================
-- DỮ LIỆU KHỞI TẠO BAN ĐẦU (SEED DATA MẪU VNPT)
-- =========================================================================

-- Seed Đơn Vị
INSERT OR IGNORE INTO units (id, code, name, parent_id, level, status, created_at) VALUES 
('u-root', 'VNPT-QNH', 'VNPT Tỉnh / Thành phố', NULL, 1, 'ACTIVE', '2026-01-01T00:00:00Z'),
('u-ttkd', 'TTKD', 'Trung tâm Kinh doanh VNPT', 'u-root', 2, 'ACTIVE', '2026-01-01T00:00:00Z'),
('u-ttcntt', 'TTCNTT', 'Trung tâm Công nghệ Thông tin', 'u-root', 2, 'ACTIVE', '2026-01-01T00:00:00Z'),
('u-ttdhtt', 'TTĐHTT', 'Trung tâm Điều hành Thông tin', 'u-root', 2, 'ACTIVE', '2026-01-01T00:00:00Z'),
('u-pkt-tc', 'PKT-TC', 'Phòng Kế toán - Tài chính', 'u-root', 2, 'ACTIVE', '2026-01-01T00:00:00Z'),
('u-pns-th', 'PNS-TH', 'Phòng Nhân sự - Tổng hợp', 'u-root', 2, 'ACTIVE', '2026-01-01T00:00:00Z');

-- Seed Tài Khoản Admin (Mật khẩu mặc định: Vnpt@2026, lưu dạng băm sha256$salt$hash)
INSERT OR IGNORE INTO users (id, hrm_code, full_name, unit_id, username, password_hash, role, must_change_password, can_view_reports, avatar_url, status, created_at) VALUES 
('user-admin', 'HRM-0001', 'Quản trị viên Hệ thống VNPT', 'u-root', 'admin', 'sha256$0123456789abcdef0123456789abcdef$d750105af5f12399ef1f7282111f5a357db968e62218d41e0acccbb7bbae114e', 'ADMIN', 0, 1, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'ACTIVE', '2026-01-01T00:00:00Z'),
('user-ttkd-1', 'HRM-10201', 'Nguyễn Văn An - Giám đốc TTKD', 'u-ttkd', 'nguyenvanan', 'sha256$0123456789abcdef0123456789abcdef$d750105af5f12399ef1f7282111f5a357db968e62218d41e0acccbb7bbae114e', 'USER', 1, 1, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'ACTIVE', '2026-01-02T00:00:00Z'),
('user-ttcntt-1', 'HRM-10301', 'Trần Thị Bích - Giám đốc TTCNTT', 'u-ttcntt', 'tranthibich', 'sha256$0123456789abcdef0123456789abcdef$d750105af5f12399ef1f7282111f5a357db968e62218d41e0acccbb7bbae114e', 'USER', 1, 1, 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80', 'ACTIVE', '2026-01-03T00:00:00Z');

-- Seed Tiêu Chí Đánh Giá Chuẩn VNPT
INSERT OR IGNORE INTO criteria (id, code, name, description, weight, min_score, max_score, order_index) VALUES
('tc-1', 'TC01', 'Tốc độ phản hồi và thời gian xử lý yêu cầu phối hợp', 'Đánh giá tính kịp thời, đúng hạn khi tiếp nhận và giải quyết văn bản, phiếu yêu cầu phối hợp giữa các đơn vị.', 1.0, 1, 10, 1),
('tc-2', 'TC02', 'Chất lượng tài liệu, hồ sơ và dữ liệu bàn giao kỹ thuật / nghiệp vụ', 'Đánh giá tính chính xác, đầy đủ, chuẩn hóa của biên bản bàn giao, tài liệu kỹ thuật, số liệu báo cáo.', 1.0, 1, 10, 2),
('tc-3', 'TC03', 'Tinh thần hợp tác, trách nhiệm và thái độ phối hợp giải quyết vướng mắc', 'Sự thiện chí, chủ động lắng nghe, không đùn đẩy trách nhiệm khi phát sinh sự cố liên đơn vị.', 1.0, 1, 10, 3),
('tc-4', 'TC04', 'Tính chủ động đề xuất giải pháp tháo gỡ khó khăn chung', 'Đưa ra các sáng kiến, giải pháp linh hoạt nhằm tối ưu hóa tiến độ công việc.', 1.0, 1, 10, 4),
('tc-5', 'TC05', 'Tuân thủ quy trình nghiệp vụ và cam kết SLA nội bộ', 'Thực hiện đúng quy chuẩn mạng lưới, quy trình bán hàng và quy định nội bộ VNPT.', 1.0, 1, 10, 5);
`;

export const CLOUDFLARE_WORKER_CODE = `/**
 * =========================================================================
 * VNPT COORDINATION EVALUATION SYSTEM - CLOUDFLARE WORKER D1 API
 * Dán toàn bộ mã này vào Cloudflare Worker Web Editor (dash.cloudflare.com)
 * =========================================================================
 * Yêu cầu:
 * 1. Binding D1 Database tên là 'DB' trong Settings -> Variables -> D1 Bindings
 * 2. KHÔNG cần đặt mật khẩu/khóa dùng chung cho Worker nữa. Xác thực bằng JWT
 *    theo từng tài khoản: đăng nhập tại POST /api/auth/login để nhận token,
 *    các API còn lại gửi kèm header "Authorization: Bearer <token>".
 * 3. (Tùy chọn) Đặt biến AUTH_SECRET trong Settings -> Variables and Secrets
 *    để cố định khóa ký JWT. Nếu không đặt, Worker tự sinh khóa ngẫu nhiên
 *    lần đầu và lưu vào bảng app_config của D1.
 */

// ---------------------------------------------------------------------------
// Hằng số & tiện ích dùng chung
// ---------------------------------------------------------------------------
const DEFAULT_PASSWORD = 'Vnpt@2026';
const JWT_TTL_SECONDS = 12 * 60 * 60; // 12 giờ

const textEncoder = new TextEncoder();

function bytesToHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return out;
}

function base64UrlEncode(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------------------------------------------------------------------------
// Băm mật khẩu: sha256$<salt hex 16 byte>$<hex SHA-256(salt + ':' + password)>
// ---------------------------------------------------------------------------
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(text));
  return bytesToHex(new Uint8Array(digest));
}

async function hashPassword(password) {
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await sha256Hex(salt + ':' + password);
  return 'sha256$' + salt + '$' + hash;
}

// Trả về { ok, isLegacyPlaintext } — plaintext cũ khớp thì ok=true để caller
// ghi lại bản băm (migration tự động khi đăng nhập/đổi mật khẩu).
async function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || stored === '') return { ok: false, isLegacyPlaintext: false };
  if (stored.startsWith('sha256$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return { ok: false, isLegacyPlaintext: false };
    const hash = await sha256Hex(parts[1] + ':' + password);
    return { ok: timingSafeEqual(hash, parts[2]), isLegacyPlaintext: false };
  }
  return { ok: timingSafeEqual(String(password), stored), isLegacyPlaintext: true };
}

// ---------------------------------------------------------------------------
// JWT HS256 bằng WebCrypto
// ---------------------------------------------------------------------------
async function getAuthSecret(env, db) {
  if (env.AUTH_SECRET) return String(env.AUTH_SECRET);
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS app_config (config_key TEXT PRIMARY KEY, config_value TEXT, updated_at TEXT)"
  ).run();
  const row = await db.prepare("SELECT config_value FROM app_config WHERE config_key = 'auth_secret'").first();
  if (row && row.config_value) return row.config_value;
  const secret = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare(
    "INSERT OR IGNORE INTO app_config (config_key, config_value, updated_at) VALUES ('auth_secret', ?, datetime('now'))"
  ).bind(secret).run();
  const saved = await db.prepare("SELECT config_value FROM app_config WHERE config_key = 'auth_secret'").first();
  return saved && saved.config_value ? saved.config_value : secret;
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signJwt(env, db, user) {
  const secret = await getAuthSecret(env, db);
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(textEncoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = base64UrlEncode(textEncoder.encode(JSON.stringify({
    sub: user.id,
    username: user.username,
    role: user.role,
    iat: now,
    exp: now + JWT_TTL_SECONDS,
  })));
  const signingInput = header + '.' + payload;
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign('HMAC', key, textEncoder.encode(signingInput));
  return signingInput + '.' + base64UrlEncode(new Uint8Array(signature));
}

// Trả payload nếu token hợp lệ (đúng chữ ký, chưa hết hạn), ngược lại null.
async function verifyJwt(env, db, token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])));
    if (header.alg !== 'HS256') return null;
    const secret = await getAuthSecret(env, db);
    const key = await importHmacKey(secret);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlDecode(parts[2]),
      textEncoder.encode(parts[0] + '.' + parts[1])
    );
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1])));
    if (!payload.sub || !payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

export default {
  async fetch(request, env, ctx) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    };

    const json = (data, status = 200) => new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
    const err = (message, status) => json({ success: false, error: message }, status);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method;
    const db = env.DB;

    if (!db) {
      return err("Chưa cấu hình D1 Database Binding với biến tên 'DB' trong Settings Worker!", 500);
    }

    // Xác thực JWT (chỉ nhận qua header Authorization: Bearer <token>).
    // Trả { user } nếu hợp lệ, hoặc { response } là lỗi 401/403 cần trả ngay.
    const requireAuth = async () => {
      const authHeader = request.headers.get('Authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const payload = await verifyJwt(env, db, token);
      if (!payload) {
        return { response: err('Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại!', 401) };
      }
      let user = null;
      try {
        user = await db.prepare("SELECT * FROM users WHERE id = ?").bind(payload.sub).first();
      } catch (e) {
        user = null;
      }
      if (!user) {
        return { response: err('Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại!', 401) };
      }
      if (user.status === 'LOCKED') {
        return { response: err('Tài khoản này hiện đang bị khóa!', 403) };
      }
      return { user };
    };

    const isAdminOnlyRoute = () => {
      if (method === 'POST' && ['/api/units', '/api/users', '/api/users/reset-password', '/api/campaigns', '/api/campaign-config', '/api/evaluators/save-batch', '/api/criteria'].includes(pathname)) return true;
      if (method === 'DELETE' && ['/api/units/', '/api/users/', '/api/campaigns/', '/api/criteria/'].some((p) => pathname.startsWith(p))) return true;
      return false;
    };

    try {
      // ---------------------------------------------------------------------
      // Endpoint công khai: health + đăng nhập
      // ---------------------------------------------------------------------
      if (pathname === '/api/health' || pathname === '/') {
        let tablesCount = 0;
        try {
          const res = await db.prepare("SELECT count(*) as count FROM sqlite_master WHERE type='table'").first();
          tablesCount = res ? res.count : 0;
        } catch (e) {}

        return json({
          success: true,
          status: 'ONLINE',
          message: 'Kết nối Cloudflare D1 thành công!',
          timestamp: new Date().toISOString(),
          tablesCount,
        });
      }

      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const username = String(body.username || '').trim();
        const password = String(body.password || '');

        let user = null;
        try {
          user = await db.prepare("SELECT * FROM users WHERE username = ?").bind(username).first();
        } catch (e) {
          user = null;
        }
        // Thông báo chung cho cả sai tên đăng nhập lẫn sai mật khẩu.
        const check = user ? await verifyPassword(password, user.password_hash) : { ok: false };
        if (!user || !check.ok) {
          return err('Tên đăng nhập hoặc mật khẩu không chính xác!', 401);
        }
        if (user.status === 'LOCKED') {
          return err('Tài khoản này hiện đang bị khóa!', 403);
        }

        // Migration tự động: mật khẩu plaintext cũ -> lưu bản băm.
        if (check.isLegacyPlaintext) {
          await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
            .bind(await hashPassword(password), user.id).run();
        }
        await db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").bind(new Date().toISOString(), user.id).run();

        const token = await signJwt(env, db, user);
        const safeUser = {
          id: user.id,
          hrmCode: user.hrm_code,
          fullName: user.full_name,
          unitId: user.unit_id,
          username: user.username,
          role: user.role,
          mustChangePassword: !!user.must_change_password,
          canViewReports: !!user.can_view_reports,
          avatarUrl: user.avatar_url,
          status: user.status
        };

        return json({ success: true, user: safeUser, token });
      }

      // ---------------------------------------------------------------------
      // Khởi tạo schema: chỉ ADMIN, trừ bootstrap lần đầu (chưa có user nào)
      // ---------------------------------------------------------------------
      if (pathname === '/api/init-schema' && method === 'POST') {
        let isBootstrap = false;
        try {
          const tableRow = await db.prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='users'"
          ).first();
          if (!tableRow) {
            isBootstrap = true;
          } else {
            const countRow = await db.prepare("SELECT count(*) as c FROM users").first();
            isBootstrap = !countRow || countRow.c === 0;
          }
        } catch (e) {
          isBootstrap = true;
        }

        if (!isBootstrap) {
          const auth = await requireAuth();
          if (auth.response) return auth.response;
          if (auth.user.role !== 'ADMIN') {
            return err('Chỉ quản trị viên (ADMIN) mới được khởi tạo lại CSDL!', 403);
          }
        }

        const statements = [
          \`CREATE TABLE IF NOT EXISTS units (id TEXT PRIMARY KEY, code TEXT UNIQUE, name TEXT, parent_id TEXT, level INTEGER, status TEXT, created_at TEXT)\`,
          \`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, hrm_code TEXT, full_name TEXT, unit_id TEXT, username TEXT UNIQUE, password_hash TEXT, role TEXT, must_change_password INTEGER, can_view_reports INTEGER, avatar_url TEXT, status TEXT, created_at TEXT, last_login_at TEXT)\`,
          \`CREATE TABLE IF NOT EXISTS campaigns (id TEXT PRIMARY KEY, code TEXT UNIQUE, name TEXT, period_type TEXT, period_value TEXT, start_date TEXT, end_date TEXT, is_locked INTEGER, description TEXT, created_at TEXT)\`,
          \`CREATE TABLE IF NOT EXISTS criteria (id TEXT PRIMARY KEY, code TEXT UNIQUE, name TEXT, description TEXT, weight REAL, min_score INTEGER, max_score INTEGER, order_index INTEGER)\`,
          \`CREATE TABLE IF NOT EXISTS campaign_target_units (campaign_id TEXT, unit_id TEXT, PRIMARY KEY (campaign_id, unit_id))\`,
          \`CREATE TABLE IF NOT EXISTS campaign_evaluating_units (campaign_id TEXT, unit_id TEXT, PRIMARY KEY (campaign_id, unit_id))\`,
          \`CREATE TABLE IF NOT EXISTS campaign_criteria (campaign_id TEXT, criterion_id TEXT, PRIMARY KEY (campaign_id, criterion_id))\`,
          \`CREATE TABLE IF NOT EXISTS campaign_evaluators (campaign_id TEXT, user_id TEXT, unit_id TEXT, assigned_at TEXT, PRIMARY KEY (campaign_id, user_id))\`,
          \`CREATE TABLE IF NOT EXISTS evaluations (id TEXT PRIMARY KEY, campaign_id TEXT, evaluator_id TEXT, evaluator_unit_id TEXT, target_unit_id TEXT, scores_json TEXT, average_score REAL, status TEXT, submitted_at TEXT, updated_at TEXT)\`,
          \`CREATE TABLE IF NOT EXISTS app_config (config_key TEXT PRIMARY KEY, config_value TEXT, updated_at TEXT)\`
        ];

        for (const sql of statements) {
          await db.prepare(sql).run();
        }

        // 1. Seed Admin & initial Users (mật khẩu lưu dạng băm sha256$...)
        await db.prepare(\`
          INSERT OR IGNORE INTO users (id, hrm_code, full_name, unit_id, username, password_hash, role, must_change_password, can_view_reports, status, created_at)
          VALUES ('user-admin', 'HRM-0001', 'Quản trị viên Hệ thống VNPT', 'u-root', 'admin', ?, 'ADMIN', 0, 1, 'ACTIVE', datetime('now'))
        \`).bind(await hashPassword(DEFAULT_PASSWORD)).run();
        await db.prepare(\`
          INSERT OR IGNORE INTO users (id, hrm_code, full_name, unit_id, username, password_hash, role, must_change_password, can_view_reports, status, created_at)
          VALUES ('user-ttkd-1', 'HRM-0101', 'Nguyễn Văn An (TT Kinh Doanh)', 'u-ttkd', 'user_ttkd1', ?, 'USER', 0, 1, 'ACTIVE', datetime('now'))
        \`).bind(await hashPassword('Vnpt@123')).run();

        // 2. Seed initial Units
        const seedUnits = [
          ['u-root', 'VNPT-TINH', 'Viễn thông Tỉnh / VNPT Địa bàn', null, 0],
          ['u-ttkd', 'TTKD', 'Trung tâm Kinh doanh VNPT', 'u-root', 1],
          ['u-ttcntt', 'TTCNTT', 'Trung tâm Công nghệ Thông tin', 'u-root', 1],
          ['u-ttdhtt', 'TTDHTT', 'Trung tâm Điều hành Thông tin', 'u-root', 1],
          ['u-pkt-tc', 'PKTTC', 'Phòng Kế toán - Tài chính', 'u-root', 1],
          ['u-p-ns', 'PNS', 'Phòng Nhân sự - Tổng hợp', 'u-root', 1],
          ['u-p-kh', 'PKH', 'Phòng Kế hoạch - Đầu tư', 'u-root', 1],
        ];
        for (const [uid, ucode, uname, uparent, ulevel] of seedUnits) {
          await db.prepare("INSERT OR IGNORE INTO units (id, code, name, parent_id, level, status, created_at) VALUES (?, ?, ?, ?, ?, 'ACTIVE', datetime('now'))")
            .bind(uid, ucode, uname, uparent, ulevel).run();
        }

        // 3. Seed initial Criteria (Thang điểm 1-10)
        const seedCriteria = [
          ['tc-1', 'TC01', 'Tốc độ phản hồi và thời gian xử lý yêu cầu phối hợp', 'Đánh giá tính kịp thời, đúng hạn khi tiếp nhận và giải quyết văn bản, phiếu yêu cầu phối hợp giữa các đơn vị.', 1.0, 1, 10, 1],
          ['tc-2', 'TC02', 'Chất lượng tài liệu, hồ sơ và dữ liệu bàn giao kỹ thuật / nghiệp vụ', 'Đánh giá tính chính xác, đầy đủ, chuẩn hóa của biên bản bàn giao, tài liệu kỹ thuật, số liệu báo cáo.', 1.0, 1, 10, 2],
          ['tc-3', 'TC03', 'Tinh thần hợp tác, trách nhiệm và thái độ phối hợp giải quyết vướng mắc', 'Sự thiện chí, chủ động lắng nghe, không đùn đẩy trách nhiệm khi phát sinh sự cố liên đơn vị.', 1.0, 1, 10, 3],
          ['tc-4', 'TC04', 'Tính chủ động đề xuất giải pháp tháo gỡ khó khăn chung', 'Đưa ra các sáng kiến, giải pháp linh hoạt nhằm tối ưu hóa tiến độ công việc chung.', 1.0, 1, 10, 4],
          ['tc-5', 'TC05', 'Tuân thủ quy trình nghiệp vụ và cam kết SLA nội bộ', 'Thực hiện đúng quy chuẩn mạng lưới, quy trình bán hàng và quy định nội bộ VNPT.', 1.0, 1, 10, 5],
        ];
        for (const [cid, ccode, cname, cdesc, cweight, cmin, cmax, corder] of seedCriteria) {
          await db.prepare("INSERT OR IGNORE INTO criteria (id, code, name, description, weight, min_score, max_score, order_index) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(cid, ccode, cname, cdesc, cweight, cmin, cmax, corder).run();
        }

        // 4. Seed initial Campaigns
        await db.prepare(\`
          INSERT OR IGNORE INTO campaigns (id, code, name, period_type, period_value, start_date, end_date, is_locked, description, created_at)
          VALUES ('camp-thang-09-2026', 'DG-T09-2026', 'Đánh giá công tác phối hợp Tháng 09/2026', 'MONTH', '2026-09', '2026-10-01T00:00:00Z', '2026-10-31T23:59:59Z', 0, 'Đợt đánh giá định kỳ công tác phối hợp Tháng 09/2026 giữa các đơn vị thuộc VNPT.', datetime('now'))
        \`).run();
        await db.prepare(\`
          INSERT OR IGNORE INTO campaigns (id, code, name, period_type, period_value, start_date, end_date, is_locked, description, created_at)
          VALUES ('camp-q1-2026', 'DG-Q1-2026', 'Đánh giá phối hợp công tác Quý 1/2026', 'QUARTER', 'Q1-2026', '2026-01-01T00:00:00Z', '2026-03-31T23:59:59Z', 0, 'Đợt đánh giá phối hợp liên phòng ban định kỳ Quý 1/2026 toàn địa bàn VNPT.', datetime('now'))
        \`).run();

        // 5. Seed initial target units & evaluating units
        const initialUnitIds = ['u-ttkd', 'u-ttcntt', 'u-ttdhtt', 'u-pkt-tc', 'u-p-ns', 'u-p-kh'];
        for (const uid of initialUnitIds) {
          await db.prepare("INSERT OR IGNORE INTO campaign_target_units (campaign_id, unit_id) VALUES ('camp-thang-09-2026', ?)").bind(uid).run();
          await db.prepare("INSERT OR IGNORE INTO campaign_evaluating_units (campaign_id, unit_id) VALUES ('camp-thang-09-2026', ?)").bind(uid).run();
          await db.prepare("INSERT OR IGNORE INTO campaign_target_units (campaign_id, unit_id) VALUES ('camp-q1-2026', ?)").bind(uid).run();
          await db.prepare("INSERT OR IGNORE INTO campaign_evaluating_units (campaign_id, unit_id) VALUES ('camp-q1-2026', ?)").bind(uid).run();
        }

        // 6. Seed initial criteria
        for (const [cid] of seedCriteria) {
          await db.prepare("INSERT OR IGNORE INTO campaign_criteria (campaign_id, criterion_id) VALUES ('camp-thang-09-2026', ?)").bind(cid).run();
          await db.prepare("INSERT OR IGNORE INTO campaign_criteria (campaign_id, criterion_id) VALUES ('camp-q1-2026', ?)").bind(cid).run();
        }

        return json({ success: true, message: 'Khởi tạo D1 Schema & dữ liệu mẫu VNPT thành công!' });
      }

      // ---------------------------------------------------------------------
      // Các endpoint còn lại: bắt buộc đăng nhập (JWT hợp lệ)
      // ---------------------------------------------------------------------
      const auth = await requireAuth();
      if (auth.response) return auth.response;
      const me = auth.user;
      const isAdmin = me.role === 'ADMIN';

      if (isAdminOnlyRoute() && !isAdmin) {
        return err('Chỉ quản trị viên (ADMIN) mới được thực hiện thao tác này!', 403);
      }

      if (pathname === '/api/sync/all' && method === 'GET') {
        // Auto-seed criteria if table is empty
        try {
          const critCountRes = await db.prepare("SELECT count(*) as c FROM criteria").first();
          if (!critCountRes || critCountRes.c === 0) {
            const seedCriteria = [
              ['tc-1', 'TC01', 'Tốc độ phản hồi và thời gian xử lý yêu cầu phối hợp', 'Đánh giá tính kịp thời, đúng hạn khi tiếp nhận và giải quyết văn bản, phiếu yêu cầu phối hợp giữa các đơn vị.', 1.0, 1, 10, 1],
              ['tc-2', 'TC02', 'Chất lượng tài liệu, hồ sơ và dữ liệu bàn giao kỹ thuật / nghiệp vụ', 'Đánh giá tính chính xác, đầy đủ, chuẩn hóa của biên bản bàn giao, tài liệu kỹ thuật, số liệu báo cáo.', 1.0, 1, 10, 2],
              ['tc-3', 'TC03', 'Tinh thần hợp tác, trách nhiệm và thái độ phối hợp giải quyết vướng mắc', 'Sự thiện chí, chủ động lắng nghe, không đùn đẩy trách nhiệm khi phát sinh sự cố liên đơn vị.', 1.0, 1, 10, 3],
              ['tc-4', 'TC04', 'Tính chủ động đề xuất giải pháp tháo gỡ khó khăn chung', 'Đưa ra các sáng kiến, giải pháp linh hoạt nhằm tối ưu hóa tiến độ công việc chung.', 1.0, 1, 10, 4],
              ['tc-5', 'TC05', 'Tuân thủ quy trình nghiệp vụ và cam kết SLA nội bộ', 'Thực hiện đúng quy chuẩn mạng lưới, quy trình bán hàng và quy định nội bộ VNPT.', 1.0, 1, 10, 5],
            ];
            for (const [cid, ccode, cname, cdesc, cweight, cmin, cmax, corder] of seedCriteria) {
              await db.prepare("INSERT OR IGNORE INTO criteria (id, code, name, description, weight, min_score, max_score, order_index) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
                .bind(cid, ccode, cname, cdesc, cweight, cmin, cmax, corder).run();
              await db.prepare("INSERT OR IGNORE INTO campaign_criteria (campaign_id, criterion_id) VALUES ('camp-q1-2026', ?)").bind(cid).run();
            }
          }
        } catch (e) {}

        const units = (await db.prepare("SELECT * FROM units ORDER BY level ASC, code ASC").all()).results || [];
        const users = (await db.prepare("SELECT id, hrm_code as hrmCode, full_name as fullName, unit_id as unitId, username, role, must_change_password as mustChangePassword, can_view_reports as canViewReports, avatar_url as avatarUrl, status, created_at as createdAt, last_login_at as lastLoginAt FROM users").all()).results || [];
        let rawCampaigns = [];
        try {
          rawCampaigns = (await db.prepare("SELECT id, code, name, period_type as periodType, period_value as periodValue, start_date as startDate, end_date as endDate, is_locked as isLocked, description, created_at as createdAt, low_score_threshold as lowScoreThreshold, min_reason_length as minReasonLength, require_reason as requireReason FROM campaigns ORDER BY created_at DESC").all()).results || [];
        } catch (e) {
          rawCampaigns = (await db.prepare("SELECT id, code, name, period_type as periodType, period_value as periodValue, start_date as startDate, end_date as endDate, is_locked as isLocked, description, created_at as createdAt FROM campaigns ORDER BY created_at DESC").all()).results || [];
        }
        const campaigns = rawCampaigns.map(c => ({
          ...c,
          isLocked: !!c.isLocked,
          lowScoreThreshold: c.lowScoreThreshold !== undefined && c.lowScoreThreshold !== null ? Number(c.lowScoreThreshold) : 6,
          minReasonLength: c.minReasonLength !== undefined && c.minReasonLength !== null ? Number(c.minReasonLength) : 50,
          requireReason: c.requireReason !== undefined && c.requireReason !== null ? !!c.requireReason : true
        }));
        const criteria = (await db.prepare("SELECT id, code, name, description, weight, min_score as minScore, max_score as maxScore, order_index as orderIndex FROM criteria ORDER BY order_index ASC").all()).results || [];
        const targetUnits = (await db.prepare("SELECT campaign_id as campaignId, unit_id as unitId FROM campaign_target_units").all()).results || [];
        const evaluatingUnits = (await db.prepare("SELECT campaign_id as campaignId, unit_id as unitId FROM campaign_evaluating_units").all()).results || [];
        const campaignCriteria = (await db.prepare("SELECT campaign_id as campaignId, criterion_id as criterionId FROM campaign_criteria").all()).results || [];
        const evaluators = (await db.prepare("SELECT campaign_id as campaignId, user_id as userId, unit_id as unitId, assigned_at as assignedAt FROM campaign_evaluators").all()).results || [];
        const rawEvals = (await db.prepare("SELECT * FROM evaluations").all()).results || [];

        const evaluations = rawEvals.map(e => ({
          id: e.id,
          campaignId: e.campaign_id,
          evaluatorId: e.evaluator_id,
          evaluatorUnitId: e.evaluator_unit_id,
          targetUnitId: e.target_unit_id,
          scores: JSON.parse(e.scores_json || '{}'),
          averageScore: e.average_score,
          status: e.status,
          submittedAt: e.submitted_at,
          updatedAt: e.updated_at
        }));

        return json({
          success: true,
          data: {
            units,
            users: users.map(u => ({ ...u, mustChangePassword: !!u.mustChangePassword, canViewReports: !!u.canViewReports })),
            campaigns,
            criteria,
            targetUnits,
            evaluatingUnits,
            campaignCriteria,
            evaluators,
            evaluations
          }
        });
      }

      if (pathname === '/api/auth/change-password' && method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const { userId, oldPassword, newPassword } = body;

        // Chỉ đổi mật khẩu cho chính mình; ADMIN đổi hộ được nhưng vẫn phải
        // đúng mật khẩu cũ của tài khoản đó.
        if (userId !== me.id && !isAdmin) {
          return err('Chỉ được đổi mật khẩu cho chính tài khoản của mình!', 403);
        }
        if (!oldPassword) {
          return err('Vui lòng nhập mật khẩu cũ!', 400);
        }
        if (!newPassword || String(newPassword).length < 6) {
          return err('Mật khẩu mới phải có tối thiểu 6 ký tự!', 400);
        }
        if (newPassword === DEFAULT_PASSWORD) {
          return err('Mật khẩu mới không được trùng mật khẩu mặc định!', 400);
        }

        const user = await db.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first();
        if (!user) {
          return err('Không tìm thấy người dùng!', 404);
        }

        const check = await verifyPassword(String(oldPassword), user.password_hash);
        if (!check.ok) {
          return err('Mật khẩu cũ không chính xác!', 400);
        }

        await db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?")
          .bind(await hashPassword(String(newPassword)), userId).run();

        return json({ success: true, message: 'Đổi mật khẩu thành công!' });
      }

      if (pathname === '/api/auth/avatar' && method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl : '';
        if (!avatarUrl) {
          return err('Thiếu ảnh đại diện!', 400);
        }
        if (avatarUrl.length > 2000000) {
          return err('Ảnh đại diện quá lớn (tối đa khoảng 1,5MB)!', 400);
        }
        // Chỉ đổi avatar của chính tài khoản đang đăng nhập.
        await db.prepare("UPDATE users SET avatar_url = ? WHERE id = ?")
          .bind(avatarUrl, me.id).run();
        return json({ success: true, message: 'Đã cập nhật ảnh đại diện!' });
      }

      if (pathname === '/api/units' && method === 'POST') {
        const u = await request.json();
        await db.prepare(\`
          INSERT INTO units (id, code, name, parent_id, level, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET code=excluded.code, name=excluded.name, parent_id=excluded.parent_id, level=excluded.level, status=excluded.status
        \`).bind(u.id, u.code, u.name, u.parentId || null, u.level || 1, u.status || 'ACTIVE', u.createdAt || new Date().toISOString()).run();
        return json({ success: true });
      }

      if (pathname.startsWith('/api/units/') && method === 'DELETE') {
        const id = pathname.split('/').pop();
        await db.prepare("DELETE FROM units WHERE id = ?").bind(id).run();
        return json({ success: true });
      }

      if (pathname === '/api/users' && method === 'POST') {
        const u = await request.json();
        // Có gửi password thì băm và cập nhật; không gửi thì giữ nguyên
        // mật khẩu cũ khi cập nhật, tài khoản mới dùng mật khẩu mặc định.
        const hasPassword = typeof u.password === 'string' && u.password.length > 0;
        const pwdHash = await hashPassword(hasPassword ? u.password : DEFAULT_PASSWORD);
        await db.prepare(\`
          INSERT INTO users (id, hrm_code, full_name, unit_id, username, password_hash, role, must_change_password, can_view_reports, avatar_url, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET hrm_code=excluded.hrm_code, full_name=excluded.full_name, unit_id=excluded.unit_id, username=excluded.username, role=excluded.role, must_change_password=excluded.must_change_password, can_view_reports=excluded.can_view_reports, avatar_url=excluded.avatar_url, status=excluded.status\${hasPassword ? ', password_hash=excluded.password_hash' : ''}
        \`).bind(u.id, u.hrmCode, u.fullName, u.unitId, u.username, pwdHash, u.role || 'USER', u.mustChangePassword ? 1 : 0, u.canViewReports ? 1 : 0, u.avatarUrl || null, u.status || 'ACTIVE', u.createdAt || new Date().toISOString()).run();
        return json({ success: true });
      }

      if (pathname.startsWith('/api/users/reset-password') && method === 'POST') {
        const { userId } = await request.json();
        await db.prepare("UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?")
          .bind(await hashPassword(DEFAULT_PASSWORD), userId).run();
        return json({ success: true, message: 'Đã reset mật khẩu về Vnpt@2026!' });
      }

      if (pathname.startsWith('/api/users/') && method === 'DELETE') {
        const id = pathname.split('/').pop();
        await db.prepare("DELETE FROM users WHERE id = ?").bind(id).run();
        return json({ success: true });
      }

      if (pathname === '/api/campaigns' && method === 'POST') {
        const c = await request.json();
        try {
          await db.prepare("ALTER TABLE campaigns ADD COLUMN low_score_threshold INTEGER DEFAULT 6").run();
        } catch (e) {}
        try {
          await db.prepare("ALTER TABLE campaigns ADD COLUMN min_reason_length INTEGER DEFAULT 50").run();
        } catch (e) {}
        try {
          await db.prepare("ALTER TABLE campaigns ADD COLUMN require_reason INTEGER DEFAULT 1").run();
        } catch (e) {}

        await db.prepare(\`
          INSERT INTO campaigns (id, code, name, period_type, period_value, start_date, end_date, is_locked, description, created_at, low_score_threshold, min_reason_length, require_reason)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET code=excluded.code, name=excluded.name, period_type=excluded.period_type, period_value=excluded.period_value, start_date=excluded.start_date, end_date=excluded.end_date, is_locked=excluded.is_locked, description=excluded.description, low_score_threshold=excluded.low_score_threshold, min_reason_length=excluded.min_reason_length, require_reason=excluded.require_reason
        \`).bind(c.id, c.code, c.name, c.periodType, c.periodValue, c.startDate, c.endDate, c.isLocked ? 1 : 0, c.description || '', c.createdAt || new Date().toISOString(), c.lowScoreThreshold ?? 6, c.minReasonLength ?? 50, c.requireReason !== false ? 1 : 0).run();
        return json({ success: true });
      }

      if (pathname.startsWith('/api/campaigns/') && method === 'DELETE') {
        const id = pathname.split('/').pop();
        await db.prepare("DELETE FROM campaigns WHERE id = ?").bind(id).run();
        await db.prepare("DELETE FROM campaign_target_units WHERE campaign_id = ?").bind(id).run();
        await db.prepare("DELETE FROM campaign_evaluating_units WHERE campaign_id = ?").bind(id).run();
        await db.prepare("DELETE FROM campaign_criteria WHERE campaign_id = ?").bind(id).run();
        await db.prepare("DELETE FROM campaign_evaluators WHERE campaign_id = ?").bind(id).run();
        await db.prepare("DELETE FROM evaluations WHERE campaign_id = ?").bind(id).run();
        return json({ success: true });
      }

      if (pathname === '/api/evaluations' && method === 'POST') {
        const ev = await request.json();
        // Người dùng thường chỉ lưu phiếu của chính mình; ADMIN lưu hộ được.
        if (!isAdmin && ev.evaluatorId !== me.id) {
          return err('Chỉ được lưu phiếu đánh giá của chính mình!', 403);
        }
        if (!isAdmin && ev.id) {
          const existing = await db.prepare("SELECT evaluator_id FROM evaluations WHERE id = ?").bind(ev.id).first();
          if (existing && existing.evaluator_id !== me.id) {
            return err('Chỉ được sửa phiếu đánh giá của chính mình!', 403);
          }
        }
        await db.prepare(\`
          INSERT INTO evaluations (id, campaign_id, evaluator_id, evaluator_unit_id, target_unit_id, scores_json, average_score, status, submitted_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET scores_json=excluded.scores_json, average_score=excluded.average_score, status=excluded.status, submitted_at=excluded.submitted_at, updated_at=excluded.updated_at
        \`).bind(ev.id, ev.campaignId, ev.evaluatorId, ev.evaluatorUnitId, ev.targetUnitId, JSON.stringify(ev.scores), ev.averageScore, ev.status || 'SUBMITTED', ev.submittedAt || new Date().toISOString(), new Date().toISOString()).run();
        return json({ success: true });
      }

      if (pathname.startsWith('/api/evaluations/') && method === 'DELETE') {
        const id = pathname.split('/').pop();
        if (!isAdmin) {
          const existing = await db.prepare("SELECT evaluator_id FROM evaluations WHERE id = ?").bind(id).first();
          if (existing && existing.evaluator_id !== me.id) {
            return err('Chỉ được xóa phiếu đánh giá của chính mình!', 403);
          }
        }
        await db.prepare("DELETE FROM evaluations WHERE id = ?").bind(id).run();
        return json({ success: true });
      }

      if (pathname === '/api/evaluators/save-batch' && method === 'POST') {
        const { campaignId, evaluators } = await request.json();
        await db.prepare("DELETE FROM campaign_evaluators WHERE campaign_id = ?").bind(campaignId).run();
        for (const ev of evaluators) {
          await db.prepare(\`INSERT INTO campaign_evaluators (campaign_id, user_id, unit_id, assigned_at) VALUES (?, ?, ?, ?)\`)
            .bind(campaignId, ev.userId, ev.unitId, ev.assignedAt || new Date().toISOString()).run();
        }
        return json({ success: true });
      }

      if (pathname === '/api/campaign-config' && method === 'POST') {
        const { campaignId, targetUnitIds, evaluatingUnitIds, criterionIds, evaluators } = await request.json();

        if (Array.isArray(targetUnitIds)) {
          await db.prepare("DELETE FROM campaign_target_units WHERE campaign_id = ?").bind(campaignId).run();
          for (const uid of targetUnitIds) {
            await db.prepare("INSERT INTO campaign_target_units (campaign_id, unit_id) VALUES (?, ?)").bind(campaignId, uid).run();
          }
        }

        if (Array.isArray(evaluatingUnitIds)) {
          await db.prepare("DELETE FROM campaign_evaluating_units WHERE campaign_id = ?").bind(campaignId).run();
          for (const uid of evaluatingUnitIds) {
            await db.prepare("INSERT INTO campaign_evaluating_units (campaign_id, unit_id) VALUES (?, ?)").bind(campaignId, uid).run();
          }
        }

        if (Array.isArray(criterionIds)) {
          await db.prepare("DELETE FROM campaign_criteria WHERE campaign_id = ?").bind(campaignId).run();
          for (const cid of criterionIds) {
            await db.prepare("INSERT INTO campaign_criteria (campaign_id, criterion_id) VALUES (?, ?)").bind(campaignId, cid).run();
          }
        }

        if (Array.isArray(evaluators)) {
          await db.prepare("DELETE FROM campaign_evaluators WHERE campaign_id = ?").bind(campaignId).run();
          for (const ev of evaluators) {
            await db.prepare("INSERT INTO campaign_evaluators (campaign_id, user_id, unit_id, assigned_at) VALUES (?, ?, ?, ?)").bind(campaignId, ev.userId, ev.unitId, ev.assignedAt || new Date().toISOString()).run();
          }
        }

        return json({ success: true });
      }

      if (pathname === '/api/criteria' && method === 'POST') {
        const c = await request.json();
        await db.prepare(\`
          INSERT INTO criteria (id, code, name, description, weight, min_score, max_score, order_index)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET code=excluded.code, name=excluded.name, description=excluded.description, weight=excluded.weight, min_score=excluded.min_score, max_score=excluded.max_score, order_index=excluded.order_index
        \`).bind(c.id, c.code, c.name, c.description || '', c.weight || 1, c.minScore || 1, c.maxScore || 10, c.orderIndex || 1).run();
        return json({ success: true });
      }

      if (pathname.startsWith('/api/criteria/') && method === 'DELETE') {
        const id = pathname.split('/').pop();
        await db.prepare("DELETE FROM criteria WHERE id = ?").bind(id).run();
        await db.prepare("DELETE FROM campaign_criteria WHERE criterion_id = ?").bind(id).run();
        return json({ success: true });
      }

      return json({ error: 'Endpoint không tồn tại' }, 404);
    } catch (err) {
      return err(err.message || 'Lỗi xử lý Cloudflare D1', 500);
    }
  }
};
`;

export const CLOUDFLARE_7_STEPS = [
  {
    step: 1,
    title: 'Tạo D1 SQL Database trên Cloudflare',
    desc: 'Truy cập dash.cloudflare.com -> Chọn menu Workers & Pages bên trái -> Chọn tab D1 SQL Database -> Bấm nút "Create Database". Đặt tên Database là "vnpt_d1_db" -> Bấm Create.',
    tag: 'dash.cloudflare.com / Workers & Pages / D1',
  },
  {
    step: 2,
    title: 'Tạo Worker API tiếp nhận kết nối',
    desc: 'Tại menu Workers & Pages -> Bấm "Create Application" -> Chọn "Create Worker" -> Đặt tên Worker là "vnpt-eval-api" -> Bấm "Deploy".',
    tag: 'Create Worker',
  },
  {
    step: 3,
    title: 'Liên kết (Bind) D1 Database vào Worker',
    desc: 'Vào trang quản lý Worker vừa tạo -> Chọn tab "Settings" -> Chọn "Variables and Secrets" -> Kéo xuống mục "D1 Database Bindings" -> Bấm "Add binding". Đặt Variable name chính xác là "DB", chọn Database là "vnpt_d1_db" -> Bấm "Save".',
    tag: 'Worker Settings -> Bindings -> DB',
  },
  {
    step: 4,
    title: 'Chạy Mã SQL Schema tạo cấu trúc bảng',
    desc: 'Vào lại D1 Database "vnpt_d1_db" -> Chọn tab "Console" -> Copy toàn bộ mã SQL Schema ở mục bên dưới, dán vào ô SQL và bấm "Execute" (Hoặc bấm nút Khởi tạo bảng ngay trên giao diện web này sau khi kết nối).',
    tag: 'D1 Console -> Execute SQL',
  },
  {
    step: 5,
    title: 'Dán Mã Nguồn Worker API vào Web Editor',
    desc: 'Quay lại Worker "vnpt-eval-api" -> Bấm nút "Edit Code" ở góc trên -> Xóa hết code mẫu hiện tại, copy toàn bộ Mã Nguồn Worker API ở mục bên dưới và dán vào -> Bấm "Save and Deploy". Không cần đặt mật khẩu/khóa dùng chung cho Worker; xác thực bằng tài khoản cá nhân (JWT). Tùy chọn: đặt biến AUTH_SECRET trong Settings -> Variables and Secrets để cố định khóa ký JWT.',
    tag: 'Worker Web Editor -> Save & Deploy',
  },
  {
    step: 6,
    title: 'Sao chép URL Worker API Cloudflare',
    desc: 'Sau khi Deploy thành công, sao chép địa chỉ URL của Worker (có định dạng ví dụ: https://vnpt-eval-api.<tên-subdomain>.workers.dev).',
    tag: 'Copy Worker URL',
  },
  {
    step: 7,
    title: 'Dán URL vào Hệ thống & Kiểm tra Kết nối',
    desc: 'Dán URL Worker vào ô "Cloudflare Worker URL" ở bảng điều khiển bên trên, bấm nút "Kiểm tra kết nối". Hệ thống sẽ báo trạng thái ONLINE màu xanh và tự động đồng bộ dữ liệu người dùng, phân quyền lên D1.',
    tag: 'Kiểm tra & Hoàn tất',
  },
];

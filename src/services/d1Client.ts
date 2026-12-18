/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Campaign,
  CampaignCriterion,
  CampaignEvaluatingUnit,
  CampaignEvaluator,
  CampaignTargetUnit,
  Criterion,
  EvaluationRecord,
  Unit,
  User,
} from '../types';
import {
  INITIAL_CAMPAIGNS,
  INITIAL_CAMPAIGN_CRITERIA,
  INITIAL_CRITERIA,
  INITIAL_EVALUATING_UNITS,
  INITIAL_EVALUATORS,
  INITIAL_TARGET_UNITS,
  INITIAL_UNITS,
  INITIAL_USERS,
} from '../constants/initialData';
import { D1_WORKER_URL } from '../config/d1Config';
import { DEFAULT_PASSWORD } from '../constants/initialData';

export interface FullSyncData {
  units: Unit[];
  users: User[];
  campaigns: Campaign[];
  criteria: Criterion[];
  targetUnits: CampaignTargetUnit[];
  evaluatingUnits: CampaignEvaluatingUnit[];
  campaignCriteria: CampaignCriterion[];
  evaluators: CampaignEvaluator[];
  evaluations: EvaluationRecord[];
}

export const D1_CONFIG_KEY = 'vnpt_d1_worker_url';
// JWT đăng nhập: sessionStorage, hoặc localStorage khi tích "Lưu đăng nhập"
export const AUTH_TOKEN_KEY = 'vnpt_eval_token';
export const AUTH_USER_KEY = 'vnpt_auth_user';
// Khóa localStorage cũ chứa toàn bộ dữ liệu nghiệp vụ — chỉ còn dùng để dọn dẹp
const LEGACY_LOCAL_STORAGE_BACKUP = 'vnpt_d1_data_store_v2';
const LEGACY_TOKEN_KEY = 'vnpt_d1_api_token';

const initialEvaluations: EvaluationRecord[] = [
  {
    id: 'eval-sample-1',
    campaignId: 'camp-q1-2026',
    evaluatorId: 'user-ttkd-1',
    evaluatorUnitId: 'u-ttkd',
    targetUnitId: 'u-ttcntt',
    scores: {
      'tc-1': { score: 9 },
      'tc-2': { score: 8 },
      'tc-3': { score: 9 },
      'tc-4': { score: 8 },
      'tc-5': { score: 9 },
    },
    averageScore: 8.6,
    status: 'SUBMITTED',
    submittedAt: '2026-03-10T14:30:00Z',
    updatedAt: '2026-03-10T14:30:00Z',
  },
  {
    id: 'eval-sample-2',
    campaignId: 'camp-q1-2026',
    evaluatorId: 'user-ttcntt-1',
    evaluatorUnitId: 'u-ttcntt',
    targetUnitId: 'u-ttkd',
    scores: {
      'tc-1': { score: 8 },
      'tc-2': { score: 7 },
      'tc-3': { score: 8 },
      'tc-4': { score: 7 },
      'tc-5': { score: 8 },
    },
    averageScore: 7.6,
    status: 'SUBMITTED',
    submittedAt: '2026-03-11T10:15:00Z',
    updatedAt: '2026-03-11T10:15:00Z',
  },
  {
    id: 'eval-sample-3',
    campaignId: 'camp-q1-2026',
    evaluatorId: 'user-ttdhtt-1',
    evaluatorUnitId: 'u-ttdhtt',
    targetUnitId: 'u-pkt-tc',
    scores: {
      'tc-1': {
        score: 5,
        lowScoreReason:
          'Thời gian phê duyệt thanh toán chi phí bảo trì mạng cáp quang còn chậm, ảnh hưởng đến tiến độ của nhà thầu viễn thông.',
      },
      'tc-2': { score: 8 },
      'tc-3': { score: 8 },
      'tc-4': {
        score: 6,
        lowScoreReason:
          'Cần linh hoạt hơn trong việc tạm ứng kinh phí ứng cứu thông tin khẩn cấp trong mùa mưa bão theo quy chuẩn VNPT.',
      },
      'tc-5': { score: 7 },
    },
    averageScore: 6.8,
    status: 'SUBMITTED',
    submittedAt: '2026-03-12T09:00:00Z',
    updatedAt: '2026-03-12T09:00:00Z',
  },
];

// Khung dữ liệu trong bộ nhớ trước khi đồng bộ từ D1 (không đọc/ghi
// localStorage dữ liệu nghiệp vụ nữa; dữ liệu thật chỉ lấy từ Worker sau
// khi đăng nhập).
function initialStore(): FullSyncData {
  return {
    units: [...INITIAL_UNITS],
    users: [...INITIAL_USERS],
    campaigns: [...INITIAL_CAMPAIGNS],
    criteria: [...INITIAL_CRITERIA],
    targetUnits: [...INITIAL_TARGET_UNITS],
    evaluatingUnits: [...INITIAL_EVALUATING_UNITS],
    campaignCriteria: [...INITIAL_CAMPAIGN_CRITERIA],
    evaluators: [...INITIAL_EVALUATORS],
    evaluations: [...initialEvaluations],
  };
}

// Dọn dẹp 1 lần: xóa bản sao dữ liệu nghiệp vụ + khóa dùng chung cũ khỏi
// localStorage của các phiên bản trước.
try {
  localStorage.removeItem(LEGACY_LOCAL_STORAGE_BACKUP);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
} catch {}

let inMemoryStore: FullSyncData = initialStore();

export const d1Client = {
  getStoredWorkerUrl(): string {
    // 1. Tự động dọn dẹp URL mẫu không tồn tại trong localStorage nếu có
    const legacy = localStorage.getItem(D1_CONFIG_KEY);
    if (
      legacy &&
      (legacy.trim() === 'https://vnpt-eval-api.workers.dev' ||
        legacy.trim() === 'http://vnpt-eval-api.workers.dev' ||
        legacy.includes('your-subdomain') ||
        legacy.includes('<'))
    ) {
      localStorage.removeItem(D1_CONFIG_KEY);
    }

    const stored = localStorage.getItem(D1_CONFIG_KEY);
    const envUrl = (import.meta.env?.VITE_D1_WORKER_URL as string) || '';
    const configUrl = D1_WORKER_URL || '';

    const candidates = [stored, envUrl, configUrl];
    for (const raw of candidates) {
      if (!raw) continue;
      const clean = raw.trim().replace(/\/+$/, '');
      if (
        clean &&
        clean !== 'https://vnpt-eval-api.workers.dev' &&
        clean !== 'http://vnpt-eval-api.workers.dev' &&
        !clean.includes('your-subdomain') &&
        !clean.includes('<')
      ) {
        return clean;
      }
    }
    return '';
  },

  setStoredWorkerUrl(url: string) {
    const clean = url.trim().replace(/\/+$/, '');
    if (clean) {
      localStorage.setItem(D1_CONFIG_KEY, clean);
    } else {
      localStorage.removeItem(D1_CONFIG_KEY);
    }
  },

  // "Lưu đăng nhập": token + user lưu localStorage (phiên 30 ngày);
  // không tích thì sessionStorage (đóng trình duyệt là hết phiên).
  // Không lưu mật khẩu ở trình duyệt.
  getAuthToken(): string {
    try {
      return sessionStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(AUTH_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  },

  setAuthToken(token: string, remember = false) {
    try {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_TOKEN_KEY);
      if (token) (remember ? localStorage : sessionStorage).setItem(AUTH_TOKEN_KEY, token);
    } catch {}
  },

  clearAuthToken() {
    try {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {}
  },

  getStoredUserJson(): string | null {
    try {
      return sessionStorage.getItem(AUTH_USER_KEY) || localStorage.getItem(AUTH_USER_KEY);
    } catch {
      return null;
    }
  },

  setStoredUser(user: unknown, remember = false) {
    try {
      sessionStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      (remember ? localStorage : sessionStorage).setItem(AUTH_USER_KEY, JSON.stringify(user));
    } catch {}
  },

  // Cập nhật user đã lưu vào đúng nơi đang lưu (local/session).
  updateStoredUser(user: unknown) {
    try {
      if (localStorage.getItem(AUTH_USER_KEY)) {
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
      } else {
        sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
      }
    } catch {}
  },

  clearStoredUser() {
    try {
      sessionStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
    } catch {}
  },

  getAuthHeaders(): Record<string, string> {
    const token = this.getAuthToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  },

  buildUrl(path: string): string {
    const workerUrl = this.getStoredWorkerUrl();
    if (!workerUrl) return '';
    const cleanUrl = workerUrl.replace(/\/+$/, '');
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${cleanUrl}${cleanPath}`;
  },

  // Kiểm tra kết nối máy chủ qua endpoint health công khai (không cần đăng nhập).
  // Tham số token giữ lại để tương thích chữ ký cũ nhưng không còn dùng.
  async testConnection(
    workerUrl: string,
    _token?: string
  ): Promise<{
    success: boolean;
    latencyMs: number;
    message: string;
    tablesCount?: number;
  }> {
    const start = performance.now();
    const cleanUrl = workerUrl.trim().replace(/\/+$/, '');

    if (!cleanUrl) {
      return {
        success: false,
        latencyMs: Math.round(performance.now() - start),
        message: 'Chưa nhập địa chỉ Cloudflare Worker URL.',
      };
    }

    try {
      const res = await fetch(`${cleanUrl}/api/health`, {
        headers: { 'Content-Type': 'application/json' },
      });
      const latencyMs = Math.round(performance.now() - start);
      const data = await res.json().catch(() => null);

      if (res.ok && data?.success) {
        return {
          success: true,
          latencyMs,
          message: data.message || 'Kết nối Cloudflare D1 thành công!',
          tablesCount: data.tablesCount ?? 8,
        };
      }

      return {
        success: false,
        latencyMs,
        message: data?.error || `Worker phản hồi mã lỗi HTTP ${res.status}`,
      };
    } catch (err: unknown) {
      const latencyMs = Math.round(performance.now() - start);
      return {
        success: false,
        latencyMs,
        message: `Không thể kết nối đến Worker "${cleanUrl}". Vui lòng kiểm tra lại URL Worker (Lỗi: ${(err as Error).message || 'Failed to fetch'}).`,
      };
    }
  },

  // Khởi tạo schema: lần đầu (chưa có tài khoản nào) không cần đăng nhập;
  // các lần sau Worker yêu cầu JWT của ADMIN nên gửi kèm token hiện tại.
  async initSchema(workerUrl: string, _token?: string): Promise<{ success: boolean; message: string }> {
    const cleanUrl = workerUrl.trim().replace(/\/+$/, '');
    if (!cleanUrl) {
      return { success: false, message: 'Chưa nhập địa chỉ Cloudflare Worker URL.' };
    }

    try {
      const res = await fetch(`${cleanUrl}/api/init-schema`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
      });
      const data = await res.json().catch(() => null);
      return {
        success: !!data?.success,
        message: data?.message || data?.error || 'Khởi tạo hoàn tất',
      };
    } catch (err: unknown) {
      return {
        success: false,
        message: 'Lỗi gửi yêu cầu tạo bảng tới Worker: ' + (err as Error).message,
      };
    }
  },

  async syncAll(): Promise<FullSyncData> {
    const workerUrl = this.getStoredWorkerUrl();

    if (workerUrl) {
      const url = this.buildUrl('/api/sync/all');
      try {
        const res = await fetch(url, {
          headers: this.getAuthHeaders(),
        });

        if (res.status === 401) {
          this.clearAuthToken();
          throw new Error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
        }

        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          throw new Error(errJson?.error || `Worker báo mã lỗi HTTP ${res.status}`);
        }

        const json = await res.json();
        if (json.success && json.data) {
          inMemoryStore = {
            units: json.data.units && json.data.units.length > 0 ? json.data.units : inMemoryStore.units,
            users: json.data.users && json.data.users.length > 0 ? json.data.users : inMemoryStore.users,
            campaigns: json.data.campaigns && json.data.campaigns.length > 0 ? json.data.campaigns : inMemoryStore.campaigns,
            criteria: json.data.criteria && json.data.criteria.length > 0 ? json.data.criteria : inMemoryStore.criteria,
            targetUnits: json.data.targetUnits && json.data.targetUnits.length > 0 ? json.data.targetUnits : inMemoryStore.targetUnits,
            evaluatingUnits: json.data.evaluatingUnits && json.data.evaluatingUnits.length > 0 ? json.data.evaluatingUnits : inMemoryStore.evaluatingUnits,
            campaignCriteria: json.data.campaignCriteria && json.data.campaignCriteria.length > 0 ? json.data.campaignCriteria : inMemoryStore.campaignCriteria,
            evaluators: json.data.evaluators && json.data.evaluators.length > 0 ? json.data.evaluators : inMemoryStore.evaluators,
            evaluations: json.data.evaluations && json.data.evaluations.length > 0 ? json.data.evaluations : inMemoryStore.evaluations,
          };
          return inMemoryStore;
        }
      } catch (e: unknown) {
        console.error('Worker sync failed:', e);
        const errMsg = (e as Error).message || '';
        if (
          errMsg.includes('Failed to fetch') ||
          errMsg.includes('NetworkError') ||
          errMsg.includes('ERR_NAME_NOT_RESOLVED')
        ) {
          throw new Error(
            `Không thể kết nối đến máy chủ Cloudflare Worker tại "${workerUrl}". Vui lòng kiểm tra lại địa chỉ Worker URL và kết nối mạng.`
          );
        }
        throw e;
      }
    }

    return { ...inMemoryStore };
  },

  async saveUnit(unit: Unit): Promise<boolean> {
    const idx = inMemoryStore.units.findIndex((u) => u.id === unit.id);
    if (idx >= 0) {
      inMemoryStore.units[idx] = unit;
    } else {
      inMemoryStore.units.push(unit);
    }

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl('/api/units'), {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(unit),
        });
      } catch (e) {
        console.error('Lỗi sync unit lên D1:', e);
      }
    }
    return true;
  },

  async deleteUnit(unitId: string): Promise<boolean> {
    inMemoryStore.units = inMemoryStore.units.filter((u) => u.id !== unitId);
    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl(`/api/units/${unitId}`), {
          method: 'DELETE',
          headers: this.getAuthHeaders(),
        });
      } catch (e) {
        console.error('Lỗi xóa unit trên D1:', e);
      }
    }
    return true;
  },

  async saveUser(
    user: User,
    password?: string
  ): Promise<{ success: boolean; syncedToD1: boolean; error?: string }> {
    const idx = inMemoryStore.users.findIndex((u) => u.id === user.id);
    const isNew = idx < 0;
    // Không bao giờ giữ mật khẩu/bản băm trong bộ nhớ phía giao diện.
    const cleanUser: User = { ...user };
    delete cleanUser.passwordHash;
    if (idx >= 0) {
      inMemoryStore.users[idx] = cleanUser;
    } else {
      inMemoryStore.users.push(cleanUser);
    }

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        // Chỉ gửi password khi admin đặt mật khẩu cụ thể hoặc tạo tài khoản
        // mới (mật khẩu mặc định). Cập nhật thông tin thường không kèm
        // password để Worker giữ nguyên mật khẩu cũ.
        const body: Record<string, unknown> = { ...cleanUser };
        if (password) body.password = password;
        else if (isNew) body.password = DEFAULT_PASSWORD;
        const res = await fetch(this.buildUrl('/api/users'), {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(body),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          return { success: true, syncedToD1: false, error: json?.error || 'Worker trả về lỗi ' + res.status };
        }
        return { success: true, syncedToD1: true };
      } catch (e: unknown) {
        console.error('Lỗi sync user lên D1:', e);
        return { success: true, syncedToD1: false, error: (e as Error).message };
      }
    }
    return { success: true, syncedToD1: false };
  },

  async deleteUser(userId: string): Promise<boolean> {
    inMemoryStore.users = inMemoryStore.users.filter((u) => u.id !== userId);
    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl(`/api/users/${userId}`), {
          method: 'DELETE',
          headers: this.getAuthHeaders(),
        });
      } catch (e) {
        console.error('Lỗi xóa user trên D1:', e);
      }
    }
    return true;
  },

  async resetUserPassword(userId: string): Promise<boolean> {
    const user = inMemoryStore.users.find((u) => u.id === userId);
    if (user) {
      user.mustChangePassword = true;
    }

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl('/api/users/reset-password'), {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ userId }),
        });
      } catch (e) {
        console.error('Lỗi reset mật khẩu trên D1:', e);
      }
    }
    return true;
  },

  async changePassword(
    userId: string,
    oldPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        const res = await fetch(this.buildUrl('/api/auth/change-password'), {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ userId, oldPassword, newPassword }),
        });
        const json = await res.json();
        if (json.success) {
          const user = inMemoryStore.users.find((u) => u.id === userId);
          if (user) user.mustChangePassword = false;
          return { success: true, message: 'Đổi mật khẩu thành công!' };
        }
        return { success: false, message: json.error || 'Đổi mật khẩu thất bại!' };
      } catch (e: unknown) {
        return { success: false, message: (e as Error).message };
      }
    }

    return {
      success: false,
      message: 'Chưa cấu hình địa chỉ máy chủ Cloudflare Worker, không thể đổi mật khẩu.',
    };
  },

  async saveCampaign(campaign: Campaign): Promise<boolean> {
    const idx = inMemoryStore.campaigns.findIndex((c) => c.id === campaign.id);
    if (idx >= 0) {
      inMemoryStore.campaigns[idx] = campaign;
    } else {
      inMemoryStore.campaigns.push(campaign);
    }

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        const res = await fetch(this.buildUrl('/api/campaigns'), {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(campaign),
        });
        if (!res.ok) {
          console.error('Worker trả về lỗi khi lưu campaign:', res.status);
          return false;
        }
      } catch (e) {
        console.error('Lỗi lưu campaign lên D1:', e);
        return false;
      }
    }
    return true;
  },

  async deleteCampaign(campaignId: string): Promise<boolean> {
    inMemoryStore.campaigns = inMemoryStore.campaigns.filter((c) => c.id !== campaignId);
    inMemoryStore.targetUnits = inMemoryStore.targetUnits.filter((t) => t.campaignId !== campaignId);
    inMemoryStore.evaluatingUnits = inMemoryStore.evaluatingUnits.filter((e) => e.campaignId !== campaignId);
    inMemoryStore.campaignCriteria = inMemoryStore.campaignCriteria.filter((c) => c.campaignId !== campaignId);
    inMemoryStore.evaluators = inMemoryStore.evaluators.filter((ev) => ev.campaignId !== campaignId);
    inMemoryStore.evaluations = inMemoryStore.evaluations.filter((ev) => ev.campaignId !== campaignId);

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl(`/api/campaigns/${campaignId}`), {
          method: 'DELETE',
          headers: this.getAuthHeaders(),
        });
      } catch (e) {
        console.warn('Xóa đợt đánh giá trên D1 (đã lưu trữ an toàn trong trình duyệt):', e);
      }
    }
    return true;
  },

  async saveCampaignConfig(
    campaignId: string,
    targetUnitIds: string[],
    evaluatingUnitIds: string[],
    evaluators: CampaignEvaluator[],
    criterionIds?: string[]
  ): Promise<boolean> {
    inMemoryStore.targetUnits = [
      ...inMemoryStore.targetUnits.filter((t) => t.campaignId !== campaignId),
      ...targetUnitIds.map((uid) => ({ campaignId, unitId: uid })),
    ];

    inMemoryStore.evaluatingUnits = [
      ...inMemoryStore.evaluatingUnits.filter((e) => e.campaignId !== campaignId),
      ...evaluatingUnitIds.map((uid) => ({ campaignId, unitId: uid })),
    ];

    inMemoryStore.evaluators = [
      ...inMemoryStore.evaluators.filter((ev) => ev.campaignId !== campaignId),
      ...evaluators,
    ];

    if (Array.isArray(criterionIds)) {
      inMemoryStore.campaignCriteria = [
        ...inMemoryStore.campaignCriteria.filter((c) => c.campaignId !== campaignId),
        ...criterionIds.map((cid) => ({ campaignId, criterionId: cid })),
      ];
    }

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        const res = await fetch(this.buildUrl('/api/campaign-config'), {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({
            campaignId,
            targetUnitIds,
            evaluatingUnitIds,
            criterionIds,
            evaluators,
          }),
        });

        // Fallback for older worker versions without /api/campaign-config
        if (!res.ok) {
          const fallbackRes = await fetch(this.buildUrl('/api/evaluators/save-batch'), {
            method: 'POST',
            headers: this.getAuthHeaders(),
            body: JSON.stringify({ campaignId, evaluators }),
          }).catch(() => null);
          if (!fallbackRes || !fallbackRes.ok) {
            return false;
          }
        }
      } catch (e) {
        console.warn('Lưu cấu hình đợt đánh giá lên D1 (đã lưu an toàn trong trình duyệt):', e);
        return false;
      }
    }
    return true;
  },

  async saveCriterion(criterion: Criterion): Promise<boolean> {
    const idx = inMemoryStore.criteria.findIndex((c) => c.id === criterion.id);
    if (idx >= 0) {
      inMemoryStore.criteria[idx] = criterion;
    } else {
      inMemoryStore.criteria.push(criterion);
    }

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl('/api/criteria'), {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(criterion),
        });
      } catch (e) {
        console.warn('Lưu tiêu chí lên D1 (đã lưu an toàn trong trình duyệt):', e);
      }
    }
    return true;
  },

  async deleteCriterion(id: string): Promise<boolean> {
    inMemoryStore.criteria = inMemoryStore.criteria.filter((c) => c.id !== id);
    inMemoryStore.campaignCriteria = inMemoryStore.campaignCriteria.filter((cc) => cc.criterionId !== id);

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl(`/api/criteria/${id}`), {
          method: 'DELETE',
          headers: this.getAuthHeaders(),
        });
      } catch (e) {
        console.warn('Xóa tiêu chí trên D1 (đã xóa an toàn trong trình duyệt):', e);
      }
    }
    return true;
  },

  async saveEvaluation(evaluation: EvaluationRecord): Promise<boolean> {
    const idx = inMemoryStore.evaluations.findIndex(
      (e) =>
        e.id === evaluation.id ||
        (e.campaignId === evaluation.campaignId &&
          e.evaluatorId === evaluation.evaluatorId &&
          e.targetUnitId === evaluation.targetUnitId)
    );
    if (idx >= 0) {
      inMemoryStore.evaluations[idx] = evaluation;
    } else {
      inMemoryStore.evaluations.push(evaluation);
    }

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl('/api/evaluations'), {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(evaluation),
        });
      } catch (e) {
        console.error('Lỗi lưu evaluation lên D1:', e);
      }
    }
    return true;
  },

  async deleteEvaluation(id: string): Promise<boolean> {
    inMemoryStore.evaluations = inMemoryStore.evaluations.filter((e) => e.id !== id);

    const workerUrl = this.getStoredWorkerUrl();
    if (workerUrl) {
      try {
        await fetch(this.buildUrl(`/api/evaluations/${id}`), {
          method: 'DELETE',
          headers: this.getAuthHeaders(),
        });
      } catch (e) {
        console.warn('Xóa evaluation trên D1:', e);
      }
    }
    return true;
  },

  async updateAvatar(userId: string, avatarUrl: string): Promise<boolean> {
    const workerUrl = this.getStoredWorkerUrl();
    if (!workerUrl) return false;
    try {
      const res = await fetch(this.buildUrl('/api/auth/avatar'), {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ avatarUrl }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        console.error('Lỗi cập nhật avatar lên D1:', json?.error || res.status);
        return false;
      }
      const user = inMemoryStore.users.find((u) => u.id === userId);
      if (user) user.avatarUrl = avatarUrl;
      return true;
    } catch (e) {
      console.error('Lỗi cập nhật avatar lên D1:', e);
      return false;
    }
  },
};

// Lớp lưu game. Mọi chỗ đọc/ghi save đều đi qua đây, để sau này thêm CloudSave (Supabase)
// mà không phải sửa code game. Hiện tại: LocalSave (localStorage), đồng bộ (sync) như code gốc.
//
// Hợp đồng của một "store":
//   load()      -> object | null
//   save(data)  -> void          (data đã kèm schema version)
//   clear()     -> void
// Khi lên mạng (giai đoạn 4): CloudSave giữ bản local làm cache, ghi lên server theo lô (debounce)
// và server kiểm tra các số quan trọng (cấp, vàng, đồ) trước khi chấp nhận.

export const SAVE_VERSION = 1;
const KEY = 'lmdh_save';
const LEGACY_KEY = 'lmwl_save'; // key của bản gốc longmen-wulin, đọc 1 lần để không mất save cũ

export class LocalSave {
  constructor(key = KEY) {
    this.key = key;
  }
  load() {
    try {
      const raw = localStorage.getItem(this.key) ?? localStorage.getItem(LEGACY_KEY);
      return raw ? migrate(JSON.parse(raw)) : null;
    } catch (e) {
      console.warn('[save] đọc save lỗi, bỏ qua', e);
      return null;
    }
  }
  save(data) {
    try {
      const out = { ...data, v: SAVE_VERSION, at: data.at ?? Date.now() };
      localStorage.setItem(this.key, JSON.stringify(out));
      return out;
    } catch (e) {
      console.warn('[save] ghi save lỗi', e);
      return null;
    }
  }
  clear() {
    localStorage.removeItem(this.key);
    localStorage.removeItem(LEGACY_KEY);
  }
}

// nâng save cũ lên schema mới; thêm case mỗi khi đổi cấu trúc save
function migrate(s) {
  if (!s || typeof s !== 'object') return null;
  if (!s.v) s.v = 1; // save của bản gốc
  return s;
}

export const store = new LocalSave();

// 全城素材清冊（S212，docs/city-asset-registry.json／.md）跟 web/public 實際檔案一致：
// 新加素材包沒登記、登記的路徑或授權檔不存在、md 總表漏列或狀態對不上、逐檔記錄的目錄多了沒寫進授權檔的模型，這裡就會失敗。
// 只比對目錄、檔名與狀態欄，授權內容對不對仍要人看。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const DOCS = fileURLToPath(new URL('../../docs/', import.meta.url));

type Asset = { id: string; path: string; licenseFile: string | null; check: string; classic: string; retro: string };
const registry = JSON.parse(readFileSync(`${DOCS}city-asset-registry.json`, 'utf-8')) as { assets: Asset[] };
const md = readFileSync(`${DOCS}city-asset-registry.md`, 'utf-8');

/** 讀目錄，略過 . 開頭的雜檔（.DS_Store、.gitkeep、編輯器暫存） */
const list = (dir: string) => readdirSync(dir).filter((n) => !n.startsWith('.'));

/** web/public 頂層：這幾個底下每一項各自登記（授權說明檔本身不算），WHOLE 是整包登記 */
const GROUPED = ['models', 'sprites', 'textures', 'sounds', 'flight', 'guild'];
const WHOLE = ['peach', 'arcade', 'home-cooking', 'mediapipe'];
const assetDirs = [...GROUPED.flatMap((g) => list(`${PUBLIC}${g}`).filter((n) => !/^licen[cs]e/i.test(n)).map((n) => `${g}/${n}`)), ...WHOLE];

/** 授權檔逐檔寫作者的目錄（CC-BY 要標示作者）：每個模型、圖檔名都要出現在同層 License.txt */
const PER_FILE = ['models/poly-pizza', 'models/home', 'models/office', 'models/sea-monsters', 'sprites/sea'];
/** 已知還沒補的（清冊「發布前要處理的」有列），補好就從這裡拿掉 */
const PER_FILE_PENDING = ['models/sea-monsters'];

/** md「## 總表」那一節的每一列：編號、路徑、Classic 3D、Retro、授權狀態 */
function tableRows() {
  const start = md.indexOf('## 總表');
  const end = md.indexOf('\n## ', start + 1);
  return md
    .slice(start, end < 0 ? undefined : end)
    .split('\n')
    .filter((l) => l.startsWith('| `'))
    .map((l) => {
      const c = l.split('|').map((s) => s.trim());
      return { id: c[1]!.replace(/`/g, ''), path: c[6]!.replace(/`/g, ''), classic: c[9], retro: c[10], check: c[11] };
    });
}

describe('全城素材清冊', () => {
  it('web/public 頂層只有已知的分類（新目錄要先決定怎麼登記）', () => {
    const unknown = list(PUBLIC).filter((n) => !GROUPED.includes(n) && !WHOLE.includes(n));
    expect(unknown, `web/public 多了沒分類的：${unknown.join('、')}\n  → 在這支測試的 GROUPED 或 WHOLE 加上它，並登記進清冊`).toEqual([]);
  });

  it('web/public 每個素材目錄都有登記', () => {
    const paths = new Set(registry.assets.map((a) => a.path));
    const missing = assetDirs.filter((d) => !paths.has(d));
    expect(missing, `沒登記的素材：${missing.join('、')}\n  → 加進 docs/city-asset-registry.json 與 .md 的總表`).toEqual([]);
  });

  it('登記的路徑合理、不重複、存在；沒有授權檔的要標缺授權檔或未宣告', () => {
    const seen = new Set<string>();
    for (const a of registry.assets) {
      expect(a.path !== '' && !a.path.startsWith('/') && !a.path.split('/').includes('..'), `${a.id} 的路徑 ${a.path} 不合理`).toBe(true);
      expect(seen.has(a.path), `${a.path} 登記了兩次`).toBe(false);
      seen.add(a.path);
      expect(existsSync(`${PUBLIC}${a.path}`), `${a.id} 的路徑 ${a.path} 不存在`).toBe(true);
      if (a.licenseFile) expect(existsSync(`${PUBLIC}${a.licenseFile}`), `${a.id} 的授權檔 ${a.licenseFile} 不存在`).toBe(true);
      else expect(['缺授權檔', 'AI 生成未宣告授權'], `${a.id} 沒有授權檔卻標「${a.check}」`).toContain(a.check);
    }
  });

  it('md 總表跟 JSON 一致（同一批編號、路徑與狀態一樣）', () => {
    const ids = registry.assets.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const rows = tableRows();
    expect(rows.map((r) => r.id).sort()).toEqual([...ids].sort());
    for (const a of registry.assets) {
      const r = rows.find((x) => x.id === a.id)!;
      expect({ path: r.path, classic: r.classic, retro: r.retro, check: r.check }, `${a.id} 的總表列跟 JSON 不一樣`).toEqual({ path: a.path, classic: a.classic, retro: a.retro, check: a.check });
    }
  });

  it('狀態只用約定的幾種', () => {
    const CHECKS = ['通過', '需標示作者', '需標示出處', '缺授權檔', '來源不明', 'AI 生成未宣告授權', '第三方著作權', '再散布待確認'];
    for (const a of registry.assets) {
      expect(CHECKS, `${a.id} 的 check`).toContain(a.check);
      expect(['使用中', '不使用'], `${a.id} 的 classic`).toContain(a.classic);
      expect(['沿用', '退場', '不適用'], `${a.id} 的 retro`).toContain(a.retro);
    }
  });

  it.each(PER_FILE.filter((d) => !PER_FILE_PENDING.includes(d)))('%s 每個模型、圖都寫進同層授權檔', (dir) => {
    const license = readFileSync(`${PUBLIC}${dir}/License.txt`, 'utf-8');
    const files = list(`${PUBLIC}${dir}`).filter((n) => /\.(glb|gltf|png|jpg)$/i.test(n));
    const missing = files.filter((f) => !license.includes(f));
    expect(missing, `${dir}/License.txt 沒寫到：${missing.join('、')}（CC-BY 要標示作者）`).toEqual([]);
  });

  it('還沒補的逐檔授權檔真的還沒補（補好了就從 PER_FILE_PENDING 拿掉）', () => {
    for (const dir of PER_FILE_PENDING) {
      const license = readFileSync(`${PUBLIC}${dir}/License.txt`, 'utf-8');
      const files = list(`${PUBLIC}${dir}`).filter((n) => /\.(glb|gltf|png|jpg)$/i.test(n));
      expect(files.some((f) => !license.includes(f)), `${dir} 已經補齊，請從 PER_FILE_PENDING 拿掉`).toBe(true);
    }
  });
});

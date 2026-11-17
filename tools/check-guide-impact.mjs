#!/usr/bin/env node
// Read-only scope reminder. Semantic guide correctness remains part of agent review.
import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2);
const at = args.indexOf('--base');
const base = at >= 0 ? args[at + 1] : 'HEAD';
if (!base || args.some((arg, i) => arg !== '--base' && i !== at + 1)) {
  process.stderr.write('Usage: node tools/check-guide-impact.mjs [--base <git-ref>]\n');
  process.exit(2);
}
const git = (...argv) => execFileSync('git', argv, { encoding: 'utf8' }).split('\n').filter(Boolean);
const files = [...new Set([...git('diff', '--name-only', base, '--'), ...git('ls-files', '--others', '--exclude-standard')])].sort();
const code = path => /^(api\/|web\/src\/)/.test(path) && !/(^|\/)(CLAUDE|AGENTS)\.md$|\.(test|spec)\.[cm]?[jt]s$/.test(path);
const city = path => /^(web\/src\/(city|pixelArt|guild)\/|web\/src\/views\/City[^/]*\.vue$|api\/internal\/(city|guild)\/)/.test(path);
const guide = path => /^web\/src\/guide\/|^web\/src\/views\/GuideView\.vue$/.test(path);
const changed = files.filter(path => code(path) && !city(path) && !guide(path));
const guideFiles = files.filter(guide);
const report = {
  base,
  guideImpactReviewRequired: changed.length > 0 || guideFiles.length > 0,
  nonCityChanges: changed,
  changedGuideFiles: guideFiles,
  inspect: ['web/src/guide/articles.ts', 'web/src/guide/tours.ts', 'web/src/guide/operationDemos.ts', 'web/src/guide/practiceSession.ts', 'web/src/guide/access.ts', 'web/src/views/GuideView.vue'],
  requiredConclusion: changed.length || guideFiles.length ? '已更新：列出文章／示範／導覽與角色驗證；或無需更新：說明行為未變及核對範圍。' : '沒有偵測到城市以外的功能修改；仍需人工核對共用行為。',
};
process.stdout.write(JSON.stringify(report, null, 2) + '\n');

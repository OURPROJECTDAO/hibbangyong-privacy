// 공개 개인정보처리방침·이용약관 생성 대본
//
// 정본 = 앱 저장소(kids-english-app)의 세 파일. 이 저장소의 HTML 은 그 글자를 그대로 옮긴 «결과물»이다.
//   src/content/privacy-v1.ts  — 방침 본문(POLICY · POLICY_TITLE · POLICY_LEAD · POLICY_MAIL)
//   src/content/terms-v1.ts    — 약관 본문(TERMS · TERMS_TITLE · TERMS_LEAD)
//   src/constants/policy.ts    — 시행일(POLICY_VERSION)
// HTML 을 손으로 고치지 않는다. 글을 바꾸려면 앱 정본을 고치고 이 대본을 다시 돌린다.
//
// 쓰는 법
//   node tools/build.mjs [--app <앱 저장소 경로>] [--ref <git ref>]          → index.html · terms.html 을 새로 쓴다
//   node tools/build.mjs --check [--app …] [--ref …]                        → 새로 만든 결과와 지금 파일이 한 글자라도 다르면 exit 1
// 기본값 = --app ../kids-english-app · --ref origin/main(앱 체크아웃의 작업 상태가 아니라 그 ref 의 글자를 읽는다)

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const CHECK = args.includes('--check');
const APP = path.resolve(ROOT, opt('--app', '../kids-english-app'));
const REF = opt('--ref', 'origin/main');

const git = (...a) => execFileSync('git', ['-C', APP, ...a], { encoding: 'utf8' });
const SHA = git('rev-parse', '--short=9', REF).trim();
const show = (p) => git('show', `${REF}:${p}`);

// 앱의 typescript 로 TS → CJS 로 옮겨 값을 꺼낸다(타입만 지우고 글자는 손대지 않는다).
const ts = createRequire(path.join(APP, 'package.json'))('typescript');
const FILES = {
  'constants/policy': 'src/constants/policy.ts',
  'content/privacy-v1': 'src/content/privacy-v1.ts',
  'content/terms-v1': 'src/content/terms-v1.ts',
};
const cache = {};
function load(key) {
  if (cache[key]) return cache[key];
  const src = show(FILES[key]);
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  cache[key] = mod.exports;
  const req = (spec) => {
    const k = Object.keys(FILES).find((f) => spec.endsWith(f) || spec.endsWith(f.split('/')[1]));
    if (!k) throw new Error(`정본 밖 import: ${spec} (${FILES[key]})`);
    return load(k);
  };
  new Function('exports', 'require', 'module', js)(mod.exports, req, mod);
  cache[key] = mod.exports;
  return mod.exports;
}

const { POLICY_VERSION } = load('constants/policy');
const { POLICY, POLICY_TITLE, POLICY_LEAD, POLICY_NOTICE = [] } = load('content/privacy-v1');   // 📢🆕10-15 «바뀌는 내용» 상자(앱 정본 POLICY_NOTICE · 옛 앱 판 = 없음 = 상자 0)
const { TERMS, TERMS_TITLE, TERMS_LEAD } = load('content/terms-v1');
if (!POLICY_VERSION || !Array.isArray(POLICY) || !Array.isArray(TERMS)) throw new Error('정본 값을 못 읽었다');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 블록 → HTML. 앱 화면(src/app/privacy.tsx · terms.tsx)이 그리는 갈래와 같다:
//   p 문단 · li 목록 한 줄(뒤따르는 sub 는 그 줄 안에 들여 쓴다) · th/row 표 · mail 문의처
function blocksHtml(blocks) {
  const out = [];
  let i = 0;
  while (i < blocks.length) {
    const b = blocks[i];
    if (b.k === 'p') { out.push(`<p>${esc(b.t)}</p>`); i++; continue; }
    if (b.k === 'mail') { out.push(`<p class="mail">${esc(b.t)}</p>`); i++; continue; }
    if (b.k === 'th' || b.k === 'row') {
      const rows = [];
      while (i < blocks.length && (blocks[i].k === 'th' || blocks[i].k === 'row')) {
        const r = blocks[i], tag = r.k === 'th' ? 'th' : 'td';
        rows.push(`<tr><${tag}>${esc(r.a)}</${tag}><${tag}>${esc(r.b)}</${tag}></tr>`);
        i++;
      }
      out.push(`<div class="tbl"><table>\n${rows.join('\n')}\n</table></div>`);
      continue;
    }
    if (b.k === 'li' || b.k === 'sub') {
      const items = [];
      while (i < blocks.length && (blocks[i].k === 'li' || blocks[i].k === 'sub')) {
        const r = blocks[i];
        const line = `${r.emoji ? esc(r.emoji) + ' ' : ''}${esc(r.t)}`;
        if (r.k === 'li' || !items.length) items.push({ t: line, subs: [] });
        else items[items.length - 1].subs.push(line);
        i++;
      }
      out.push('<ul>\n' + items.map((it) => `<li>${it.t}${it.subs.map((s) => `<p class="sub">${s}</p>`).join('')}</li>`).join('\n') + '\n</ul>');
      continue;
    }
    throw new Error(`모르는 갈래: ${b.k}`);
  }
  return out.join('\n');
}

const STYLE = `body{margin:0;background:#fff;color:#222;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;font-size:16px;line-height:1.7;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:40rem;margin:0 auto;padding:1.25rem 1rem 3rem}
nav{font-size:.9rem;margin:.25rem 0 1rem}nav a{color:#1a5fb4}
h1{font-size:1.5rem;margin:.5rem 0}h2{font-size:1.1rem;margin:2rem 0 .5rem}
.tbl{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.95rem}th,td{border:1px solid #ddd;padding:.4rem .5rem;text-align:left;vertical-align:top}th{background:#f5f5f5}
ul{padding-left:1.25rem}li{margin:.25rem 0}.sub{margin:.25rem 0 0;color:#444}
.mail{user-select:all}
/* 📢10-15 «바뀌는 내용» 상자 */
.notice{background:#fff7e0;border:1px solid #f0d58a;border-radius:.6rem;padding:.75rem 1rem;margin:0 0 1rem}.notice p{margin:.2rem 0}.notice b{font-size:1.02rem}.nw{white-space:nowrap}
footer{max-width:40rem;margin:0 auto;padding:1rem 1rem 2.5rem;border-top:1px solid #ddd;font-size:.85rem;color:#555}footer p{margin:.15rem 0}`;

// 🏢사업자 정보 바닥글(2026-09-29 · AGENT6 · CTO 17:3x) — 본인인증·PG 심사 담당이 «홈페이지 하단 사업자 정보»를 본다(MOBILE-OK FAQ 반려 사유).
//   앱 정본(방침·약관 글)이 아니라 «이 사이트»의 표시라 여기에 둔다. 🔒모르는 값은 안 적는다 — 대표자명·주소·전화는 ✍️ 값이 오면 한 줄씩 더한다.
const BIZ = [
  ['상호', '에스에스일레븐'],
  ['사업자등록번호', '223-12-94953'],
  ['개인정보 보호책임자', '정상'],
  ['문의', 'help@hibbangyong.com'],
];

/** 📢«바뀌는 내용» 상자 — 첫 줄 = 굵은 머리 · 나머지 = 문단 · «이전 방침 보기» = 같은 폴더 사본(privacy-2026-10-06.html · 이 저장소·홈페이지 둘 다 같은 이름). */
const PREV_POLICY = 'privacy-2026-12-03.html';   // 👥12-04 10판 제17조(친구 · ✍️ 1335·1350) — 바로 앞 판(9판 · 12-03 제16조 지움) 사본 · 옛 privacy-2026-10-06·10-16·11-10·11-13·11-30.html 은 그대로 둔다
/** 날짜(YYYY-MM-DD)가 붙임표에서 줄바꿈되지 않게(10-15 폰 사진 «2026-/10-15») — 글자 대조는 이 감싸개를 걷고 잰다(아래 want). */
const nwDates = (h) => h.replace(/\d{4}-\d{2}-\d{2}/g, (d) => `<span class="nw">${d}</span>`);
function noticeHtml(lines) {
  if (!Array.isArray(lines) || lines.length === 0) return '';
  const [head, ...rest] = lines;
  const nl = '\n';
  return [`<aside class="notice">`, `<p><b>${nwDates(esc(head))}</b></p>`, ...rest.map((l) => `<p>${nwDates(esc(l))}</p>`), `<p><a href="${PREV_POLICY}">이전 방침 보기 ›</a></p>`, `</aside>`].join(nl);
}

function page({ title, lead, sections, other, notice = [] }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>하이빵용 ${esc(title)}</title>
<!-- 생성물 · 손으로 고치지 말 것 · 정본 = kids-english-app src/content/*.ts · 시행일 ${esc(POLICY_VERSION)} · node tools/build.mjs -->
<style>
${STYLE}
</style>
</head>
<body>
<main>
<h1>${esc(title)}</h1>
<nav><a href="${other.href}">${esc(other.label)}</a></nav>
${noticeHtml(notice)}
<p>${esc(lead)}</p>
${sections.map((s) => `<h2>${esc(`${s.n}. ${s.head}`)}</h2>\n${blocksHtml(s.blocks)}`).join('\n')}
</main>
<footer>
${BIZ.map(([k, v]) => `<p>${esc(k)} ${esc(v)}</p>`).join('\n')}
</footer>
</body>
</html>
`;
}

const outputs = {
  'index.html': page({ title: POLICY_TITLE, lead: POLICY_LEAD, sections: POLICY, other: { href: 'terms.html', label: '이용약관 보기' }, notice: POLICY_NOTICE }),
  'terms.html': page({ title: TERMS_TITLE, lead: TERMS_LEAD, sections: TERMS, other: { href: './', label: '개인정보처리방침 보기' } }),
};

// 글자 대조 — 정본의 모든 글자열이 결과 HTML 안에 (이스케이프된 채) 그대로 들어 있어야 한다.
function strings(sections) {
  const s = [];
  for (const sec of sections) { s.push(sec.head); for (const b of sec.blocks) for (const k of ['t', 'a', 'b']) if (b[k] != null) s.push(b[k]); }
  return s;
}
const want = { 'index.html': [POLICY_TITLE, POLICY_LEAD, ...POLICY_NOTICE, ...strings(POLICY)], 'terms.html': [TERMS_TITLE, TERMS_LEAD, ...strings(TERMS)] };
for (const [f, list] of Object.entries(want)) {
  const plain = outputs[f].replace(/<span class="nw">|<\/span>/g, '');
  const miss = list.filter((t) => !plain.includes(esc(t)));
  if (miss.length) throw new Error(`${f} 에 정본 글자 ${miss.length}줄이 없다: ${miss[0]}`);
}
// 내부 표식이 새면 안 된다(옛 공개본의 «[정식 출시 전 법무 검토 · R2]» 류).
for (const [f, html] of Object.entries(outputs)) if (html.includes('법무 검토')) throw new Error(`${f} 에 내부 표식`);
// ✉️Cloudflare 이메일 주소 난독화 끄기(2026-10-12 · CTO) — 홈페이지가 Cloudflare 뒤로 가자 주소가 «[email protected]» ＋ email-decode 스크립트로 바뀌었다
//   ⇒ 글자 대조 «뒤»에 주소마다 <!--email_off-->…<!--/email_off-->(Cloudflare 문서의 제외 표식 · 주석이라 화면·글자 0)
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
for (const f of Object.keys(outputs)) outputs[f] = outputs[f].replace(EMAIL, (m) => `<!--email_off-->${m}<!--/email_off-->`);

let bad = 0;
for (const [f, html] of Object.entries(outputs)) {
  const p = path.join(ROOT, f);
  if (CHECK) {
    // 윈도 체크아웃은 CRLF 로 풀릴 수 있다(core.autocrlf) — 줄바꿈만 맞추고 글자는 그대로 댄다.
    const cur = existsSync(p) ? readFileSync(p, 'utf8').replace(/\r\n/g, '\n') : '';
    if (cur !== html) { console.log(`✗ ${f} — 정본(${SHA})으로 새로 만든 것과 다르다`); bad++; }
    else console.log(`✓ ${f} — 정본 ${SHA} 과 한 글자도 안 다르다`);
  } else {
    writeFileSync(p, html);
    console.log(`wrote ${f} ← kids-english-app ${SHA} · 시행일 ${POLICY_VERSION}`);
  }
}
process.exit(bad ? 1 : 0);

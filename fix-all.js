const fs = require('fs');
const { execSync } = require('child_process');

function log(msg, color='') {
    console.log(`\x1b[${color}m${msg}\x1b[0m`);
}

// 1. إصلاح site.js
let siteJs = fs.readFileSync('./js/site.js', 'utf8');
// إصلاح الخطأ النحوي (تحويل `n إلى سطر جديد)
siteJs = siteJs.replace(/\*\/`n\s*var NEWS_PAGES/, '*/\n  var NEWS_PAGES');
// إزالة الكاش من ملف الأخبار
siteJs = siteJs.replace(/fetch\('\/data\/news\.json\?t=' \+ Date\.now\(\)\)/, "fetch('/data/news.json')");
// إصلاح الكوكيز للزوار العائدين
siteJs = siteJs.replace(
    "function initCookieConsent() {\n    if (localStorage.getItem('cookie_consent')) return;",
    "function initCookieConsent() {\n    var consent = localStorage.getItem('cookie_consent');\n    if (consent === 'accepted') { analytics(); return; }\n    if (consent === 'rejected') { return; }"
);
fs.writeFileSync('./js/site.js', siteJs, 'utf8');
log('✅ 1. تم إصلاح site.js (الخطأ النحوي والكوكيز)', '32');

// 2. إصلاح الأيقونات المشوهة (Mojibake) في config.js
let configJs = fs.readFileSync('./js/config.js', 'utf8');
configJs = configJs.replace(/ًںڈ /g, '🏠');
configJs = configJs.replace(/ًں”Œ/g, '🔌');
configJs = configJs.replace(/ًںڑ—/g, '🚗');
configJs = configJs.replace(/ًں§°/g, '🧰');
configJs = configJs.replace(/ًں’،/g, '💡');
fs.writeFileSync('./js/config.js', configJs, 'utf8');
log('✅ 2. تم إصلاح الأيقونات في config.js', '32');

// إصلاح نصوص Sending...
['./admin.html', './contact.html', './article.html'].forEach(file => {
    if (fs.existsSync(file)) {
        let content = fs.readFileSync(file, 'utf8');
        content = content.replace(/Sendingâ€¦/g, 'Sending...');
        fs.writeFileSync(file, content, 'utf8');
    }
});
log('✅ 3. تم إصلاح نصوص Sending...', '32');

// 3. إصلاح ملفات SQL (استبدال $ بـ $$)
const sql004 = `CREATE TABLE IF NOT EXISTS public.page_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    path TEXT NOT NULL,
    viewed_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable insert for all users" ON public.page_views;
DROP POLICY IF EXISTS "Enable select for all users" ON public.page_views;

CREATE OR REPLACE FUNCTION public.increment_page_view(p_path TEXT)
RETURNS void AS $$
BEGIN
    IF p_path IS NULL OR char_length(p_path) > 255 THEN
        RAISE EXCEPTION 'Invalid path';
    END IF;
    INSERT INTO public.page_views (path) VALUES (p_path);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.increment_page_view(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_page_view(TEXT) TO anon, authenticated;`;
fs.writeFileSync('./sql/migrations/004_page_views.sql', sql004, 'utf8');

const sql005 = `CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN (
    auth.uid() = 'YOUR_ADMIN_UID_HERE'::uuid
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read articles" ON public.articles;
DROP POLICY IF EXISTS "Admin can insert articles" ON public.articles;
DROP POLICY IF EXISTS "Admin can update articles" ON public.articles;
DROP POLICY IF EXISTS "Admin can delete articles" ON public.articles;

CREATE POLICY "Public can read articles" ON public.articles FOR SELECT USING (published = true OR public.is_admin());
CREATE POLICY "Admin can insert articles" ON public.articles FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "Admin can update articles" ON public.articles FOR UPDATE USING (public.is_admin());
CREATE POLICY "Admin can delete articles" ON public.articles FOR DELETE USING (public.is_admin());`;
fs.writeFileSync('./sql/migrations/005_admin_by_uid.sql', sql005, 'utf8');
log('✅ 4. تم إصلاح ملفات SQL وإضافة الحماية (Hardening)', '32');

// 4. إصلاح article.html
let articleHtml = fs.readFileSync('./article.html', 'utf8');
articleHtml = articleHtml.replace(/<meta name="robots" content="index, follow[^"]*">/g, '<meta name="robots" content="noindex, follow">');
fs.writeFileSync('./article.html', articleHtml, 'utf8');
log('✅ 5. تم إصلاح article.html (noindex)', '32');

// 5. إضافة فحص JS في checks.mjs
let checks = fs.readFileSync('./scripts/checks.mjs', 'utf8');
if (!checks.includes('JavaScript Syntax Check')) {
    const jsCheckCode = `import { execSync } from 'child_process';\nimport fs from 'fs';\nconsole.log('\\n0. JavaScript Syntax Check');\nconst jsFiles = fs.readdirSync('./js').filter(f => f.endsWith('.js') && !f.includes('.min.'));\nlet jsFailed = false;\njsFiles.forEach(file => {\n  try {\n    execSync(\`node --check ./js/\${file}\`, { stdio: 'pipe' });\n    console.log(\`  ✅ js/\${file}\`);\n  } catch (e) {\n    console.log(\`  ❌ js/\${file} - \${e.message}\`);\n    jsFailed = true;\n  }\n});\nif (jsFailed) process.exit(1);\n\n`;
    fs.writeFileSync('./scripts/checks.mjs', jsCheckCode + checks, 'utf8');
}
log('✅ 6. تم تحديث checks.mjs لفحص صياغة JavaScript', '32');

// 6. تحديث GitHub Actions
const buildYml = `name: Build & Deploy TechPulse
on:
  push:
    branches: [ "main" ]
  schedule:
    - cron: '*/30 * * * *'
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci || npm install
      - run: npm test
      - run: node scripts/build-feeds.mjs
      - name: Deploy to GitHub Pages
        uses: peaceiris/actions-gh-pages@v4
        with:
          github_token: \${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./
          exclude_assets: '_backup_*,sql,scripts,.github,node_modules'`;
fs.writeFileSync('./.github/workflows/build.yml', buildYml, 'utf8');
log('✅ 7. تم تحديث GitHub Actions', '32');

// 7. التنظيف
['./_backup_before_fix', './_backup_before_js_fix', './_backup_final_fixes'].forEach(dir => {
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
});
if (fs.existsSync('./sw.js')) fs.unlinkSync('./sw.js');
fs.writeFileSync('./.gitignore', `_backup_*\nnode_modules/\n.env\n.DS_Store\nsql/\n.github/\ndata/news.json`, 'utf8');
log('✅ 8. تم حذف النسخ الاحتياطية وإنشاء .gitignore', '32');

log('\n🎉 اكتمل الإصلاح الشامل!', '36');
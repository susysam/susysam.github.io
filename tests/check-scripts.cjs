const fs = require('node:fs');
const vm = require('node:vm');
const cp = require('node:child_process');
let scripts = 0;
// Pages with account controls or synced data load the account module. Other pages must not load it.
// about.html keeps its original module tags and is left unchanged.
const accountPages = new Set(['index.html', 'start27.html', 'settings.html', 'games.html', 'movie+tv.html', 'tabs.html', 'about.html']);
for (const file of fs.readdirSync('.')) {
  if (file.endsWith('.js')) {
    cp.execFileSync(process.execPath, ['--check', file], {stdio:'pipe'});
    scripts++;
  }
  if (file.endsWith('.html')) {
    const html = fs.readFileSync(file, 'utf8');
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (!match[2].trim() || /\btype=["']module/.test(match[1])) continue;
      new vm.Script(match[2], {filename:file}); scripts++;
    }
    const modules = (html.match(/src="\/firebase-config.js"/g) || []).length;
    if (accountPages.has(file) && modules !== 1) {
      throw new Error('Expected one Firebase module on page: ' + file);
    }
    if (!accountPages.has(file) && modules !== 0) {
      throw new Error('Unexpected Firebase module on page: ' + file);
    }
  }
}
console.log('PASS: ' + scripts + ' JavaScript files and inline scripts parse; account pages load one account module and other pages load none.');

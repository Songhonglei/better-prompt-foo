const key = 'promptfoo.lab.locale';
let locale = 'zh-CN';
try {
  if (localStorage.getItem(key) === 'en') {
    locale = 'en';
  }
} catch {
  // Storage is optional for the default locale.
}

export const labZh = locale === 'zh-CN';
document.documentElement.lang = locale;

let edited = false;
document.addEventListener(
  'input',
  () => {
    edited = true;
  },
  { capture: true },
);

export function changeLanguage() {
  if (
    edited &&
    !window.confirm(
      labZh
        ? '切换语言会刷新本页，未保存的更改可能丢失。继续切换？'
        : 'Changing language reloads this page. Unsaved changes may be lost. Continue?',
    )
  ) {
    return;
  }
  try {
    localStorage.setItem(key, labZh ? 'en' : 'zh-CN');
    window.location.reload();
  } catch {
    window.alert(
      labZh
        ? '请允许此网站使用本地存储后重试。'
        : 'Allow local storage for this site and try again.',
    );
  }
}

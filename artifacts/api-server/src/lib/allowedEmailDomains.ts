const ALLOWED_DOMAINS = new Set([
  "gmail.com", "googlemail.com",
  "outlook.com", "hotmail.com", "hotmail.co.uk", "hotmail.fr", "hotmail.de",
  "hotmail.it", "hotmail.es", "live.com", "live.co.uk", "live.fr",
  "live.de", "live.it", "live.com.au", "live.ca", "live.in",
  "msn.com", "windowslive.com", "passport.com",
  "icloud.com", "me.com", "mac.com",
  "yahoo.com", "yahoo.co.uk", "yahoo.co.in", "yahoo.ca", "yahoo.com.au",
  "yahoo.com.br", "yahoo.fr", "yahoo.de", "yahoo.it", "yahoo.es",
  "yahoo.in", "yahoo.com.ar", "yahoo.com.mx", "yahoo.co.jp",
  "ymail.com", "rocketmail.com",
  "aol.com", "aim.com",
  "protonmail.com", "protonmail.ch", "proton.me", "pm.me",
  "zoho.com", "zohomail.com",
  "mail.com", "email.com", "usa.com", "europe.com",
  "gmx.com", "gmx.net", "gmx.de", "gmx.at", "gmx.ch",
  "tutanota.com", "tutanota.de", "tutamail.com", "tuta.com", "keemail.me",
  "fastmail.com", "fastmail.fm", "fastmail.net", "fastmail.org",
  "hey.com",
  "yandex.com", "yandex.ru", "ya.ru",
  "rediffmail.com",
  "inbox.com",
  "hushmail.com",
  "mailfence.com",
  "runbox.com",
  "posteo.de", "posteo.net",
  "startmail.com",
  "disroot.org",
  "cock.li",
  "vivaldi.net",
  "riseup.net",
  "securly.com",
  "ipage.com",
  "att.net", "sbcglobal.net", "bellsouth.net", "ameritech.net",
  "verizon.net",
  "comcast.net", "xfinity.com",
  "cox.net",
  "charter.net",
  "btinternet.com", "btopenworld.com", "bt.com",
  "sky.com", "talktalk.net",
  "virginmedia.com",
  "o2.pl", "wp.pl", "onet.pl",
  "seznam.cz", "email.cz",
  "web.de",
  "libero.it", "alice.it", "tin.it",
  "orange.fr", "laposte.net", "free.fr", "sfr.fr",
  "terra.com.br", "bol.com.br", "uol.com.br",
  "rambler.ru", "mail.ru", "bk.ru", "inbox.ru", "list.ru",
  "naver.com", "kakao.com", "hanmail.net", "daum.net",
  "qq.com", "163.com", "126.com", "sina.com", "sohu.com",
  "edu.com",
]);

export function isAllowedEmailDomain(email: string): boolean {
  const parts = email.toLowerCase().trim().split("@");
  if (parts.length !== 2) return false;
  const domain = parts[1];
  return ALLOWED_DOMAINS.has(domain);
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

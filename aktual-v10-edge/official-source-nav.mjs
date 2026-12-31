// Keep discovery navigation on the confirmed production host. The old
// same-origin per-country directory remains available until an equivalent
// edition route is deployed. Never link to the public Pages mirror as an origin.
export function officialSourceNav(){
 return '<nav aria-label="Izvori i RSS" style="text-align:center;padding:12px"><a href="/aktual/api/rss/central">RSS Aktual Media</a>　·　<a href="/gnk-aktual/novosti/rss-izvori/">RSS izvori po zemljama</a>　·　<a href="/aktual/izvori-uzivo/">Izvori uživo po državama</a></nav>'
}

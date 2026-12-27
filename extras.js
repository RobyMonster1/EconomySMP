/*
  ECONOMYSMP — SCRIPTURILE ADĂUGATE DIN PANOU
  Rulează doar pe magazin și pe paginile /p/, niciodată în cont sau în panou.
  Dacă un script strică site-ul, deschide-l cu ?faraScripturi la finalul adresei.
*/
window.runSiteScripts = list => {
  if (new URLSearchParams(location.search).has("faraScripturi")) return;
  for (const { name, kind, code } of list) {
    try {
      if (kind === "html") {
        // createContextualFragment execută și etichetele <script> din codul lipit
        document.body.append(document.createRange().createContextualFragment(code));
      } else {
        const el = document.createElement(kind === "css" ? "style" : "script");
        el.textContent = code;
        document.head.append(el);
      }
    } catch (error) { console.error(`Scriptul „${name}” are o eroare:`, error); }
  }
};
{
  const data = document.getElementById("siteScripts");
  if (data) window.runSiteScripts(JSON.parse(data.textContent));
}

/**
 * Overload → Google Sheet receiver (paste into the Sheet's Extensions → Apps Script).
 * Setup: Project Settings → Script properties → add SYNC_KEY = the same key you type in Overload.
 * Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone → copy the /exec URL into Overload.
 * The key stops strangers writing to your Sheet; never commit your key or URL to GitHub.
 */
function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  var key = PropertiesService.getScriptProperties().getProperty('SYNC_KEY');
  if (!key || body.token !== key || body.kind !== 'overload-sync-v1') return out_('denied');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var days = sheet_(ss, 'Days', ['date', 'habits', 'workouts', 'runs', 'weight', 'trainingSession', 'updatedAt']);
    var existing = {};
    var vals = days.getDataRange().getValues();
    for (var i = 1; i < vals.length; i++) existing[String(vals[i][0])] = i + 1;
    (body.days || []).forEach(function (d) {
      var row = [d, j_(body.habits, d), j_(body.workouts, d), j_(body.runs, d), j_(body.weights, d), j_(body.trainingSessions, d), body.sentAt];
      if (row.slice(1, 6).every(function (c) { return c === ''; })) return;
      if (existing[d]) days.getRange(existing[d], 1, 1, row.length).setValues([row]);
      else { days.appendRow(row); existing[d] = days.getLastRow(); }
    });
    days.getRange('A:A').setNumberFormat('@');
    var weekly = sheet_(ss, 'Weekly', ['week', 'summary', 'sentAt']);
    var week = String((body.weeklySummary || '').split('\n')[0]);
    var wv = weekly.getDataRange().getValues(), found = 0;
    for (var k = 1; k < wv.length; k++) if (wv[k][0] === week) found = k + 1;
    var wrow = [week, body.weeklySummary || '', body.sentAt];
    if (found) weekly.getRange(found, 1, 1, 3).setValues([wrow]); else weekly.appendRow(wrow);
  } finally { lock.releaseLock(); }
  return out_('ok');
}
function sheet_(ss, name, header) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.appendRow(header);
  return sh;
}
function j_(obj, d) { return obj && obj[d] !== undefined ? JSON.stringify(obj[d]) : ''; }
function out_(s) { return ContentService.createTextOutput(s); }

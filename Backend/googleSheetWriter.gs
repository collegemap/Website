function doPost(e) {
  const properties = PropertiesService.getScriptProperties();
  const expectedToken = properties.getProperty('DAILY_TARGET_WRITER_TOKEN');

  try {
    if (!expectedToken) {
      throw new Error('Writer script properties are not configured.');
    }

    const payload = JSON.parse((e.postData && e.postData.contents) || '{}');
    if (payload.token !== expectedToken) {
      return jsonResponse({ success: false, error: 'Unauthorized writer request.' });
    }
    if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(payload.date || '') ||
        !Array.isArray(payload.questions) || payload.questions.length === 0) {
      return jsonResponse({ success: false, error: 'Invalid date or question list.' });
    }

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet) {
      throw new Error('This writer must be deployed from a spreadsheet-bound Apps Script project.');
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      payload.questions.forEach(question => {
        const sheet = spreadsheet.getSheets().find(
          tab => String(tab.getSheetId()) === String(question.sheetTabGid)
        );
        const row = Number(question.sheetRow);
        const usedColumn = Number(question.usedColumn);
        if (!sheet || !Number.isInteger(row) || row < 1 ||
            !Number.isInteger(usedColumn) || usedColumn < 1 ||
            usedColumn >= sheet.getMaxColumns()) {
          throw new Error('Invalid sheet tab, row, or Used column.');
        }

        sheet.getRange(row, usedColumn, 1, 2).setValues([[true, payload.date]]);
      });
    } finally {
      lock.releaseLock();
    }

    return jsonResponse({ success: true });
  } catch (error) {
    console.error('[Daily Target sheet writer] ' + error.message);
    return jsonResponse({ success: false, error: error.message });
  }
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

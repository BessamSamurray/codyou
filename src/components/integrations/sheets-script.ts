export const SHEETS_APPS_SCRIPT = `function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  var SECRET = 'CHANGE_ME';
  if (SECRET !== 'CHANGE_ME' && body.secret !== SECRET) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'unauthorized' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var headers = ['Order', 'Customer', 'Phone', 'Wilaya', 'Commune', 'Address', 'Product',
    'Qty', 'Total', 'Delivery', 'Status', 'Source', 'Created at', 'Event'];
  if (sheet.getLastRow() === 0) sheet.appendRow(headers);
  var rows = body.rows || [];
  var existing = {};
  if (sheet.getLastRow() > 1) {
    var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) existing[String(values[i][0])] = i + 2;
  }
  rows.forEach(function (r) {
    var row = [r.order_number, r.customer_name, r.phone, r.wilaya, r.commune, r.address,
      r.product, r.quantity, r.total, r.delivery_price, r.status, r.source, r.created_at, r.event];
    var at = r.order_number && existing[String(r.order_number)];
    if (at) sheet.getRange(at, 1, 1, row.length).setValues([row]);
    else {
      sheet.appendRow(row);
      if (r.order_number) existing[String(r.order_number)] = sheet.getLastRow();
    }
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true, count: rows.length }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

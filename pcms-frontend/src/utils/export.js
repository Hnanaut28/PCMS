"use strict";
function exportCsv(title, headers, rows) {
  let csv =
    "\ufeff" +
    [headers, ...rows]
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              String(x ?? "")
                .replace(/"/g, '""')
                .replace(/^([\t\r\n]|\s*[=+@-])/, "'$1") +
              '"',
          )
          .join(";"),
      )
      .join("\r\n");
  let blob = new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = title + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("Đã xuất CSV.");
}
function printReport(title, headers, rows) {
  let old = $(".report-print");
  if (old) old.remove();
  let el = document.createElement("section");
  el.className = "report-print";
  el.innerHTML =
    "<h1>" +
    e(title) +
    "</h1><p>Ngày lập: " +
    dt(date()) +
    "</p>" +
    table(
      headers,
      rows.map((r) => r.map(e)),
    );
  document.body.append(el);
  window.print();
}

"use strict";
function movements(id, until = "9999-12-31") {
  const a = [];
  for (let n of db.receipts.filter(
    (n) => n.state === "confirmed" && n.date <= until,
  ))
    n.lines.forEach((l, i) => {
      if (l.item === id)
        a.push({
          date: n.date,
          code: n.code,
          kind: "Nhập kho",
          plan: n.plan,
          delta: l.qty,
          price: l.price,
          creator: n.creator,
          created: n.created || n.date,
          priority: 0,
        });
    });
  for (let n of db.issues.filter(
    (n) => n.state === "confirmed" && n.date <= until,
  ))
    n.lines.forEach((l) => {
      if (l.item === id)
        a.push({
          date: n.date,
          code: n.code,
          kind: "Xuất kho",
          delta: -l.qty,
          price: l.price,
          creator: n.creator,
          created: n.created || n.date,
          priority: 1,
        });
    });
  for (let n of db.checks.filter(
    (n) => n.state === "confirmed" && n.date <= until && n.item === id,
  ))
    a.push({
      date: n.date,
      code: n.code,
      kind: "Kiểm kê",
      delta: n.applied - n.book,
      price: 0,
      creator: n.creator,
      created: n.confirmedAt || n.created || n.date,
      priority: 2,
    });
  return a.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.created.localeCompare(b.created) ||
      a.priority - b.priority,
  );
}
const stock = (id, until) => sum(movements(id, until), (m) => m.delta),
  refPrice = (id) => item(id)?.price || 0;

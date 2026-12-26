"use strict";
function issuedQty(pid, mid) {
  return sum(
    db.issues.filter((x) => x.state === "confirmed" && x.plan === pid),
    (n) =>
      sum(
        n.lines.filter((l) => l.item === "m" + mid),
        (l) => l.qty,
      ),
  );
}
function isLate(p) {
  return p.state !== "Hoàn thành" && p.end < date();
}
function exceeds(p) {
  return (
    p.bom.filter((b) => issuedQty(p.id, b.mid) > b.qty * p.qty + 1e-8) || []
  );
}
function alerts() {
  if (!user) return [];
  let a = [];
  if (user.role === "manager") {
    for (const n of db.checks.filter(n => n.state === "review"))
      a.push({ text: n.code + " · Chờ duyệt chênh lệch", page: "checks" });
    for (let p of db.plans) {
      if (isLate(p))
        a.push({ text: p.code + " · Chậm tiến độ", page: "tracking" });
      if (exceeds(p).length)
        a.push({ text: p.code + " · Vượt định mức NVL", page: "tracking" });
    }
  }
  if (user.role === "warehouse") {
    for (let m of db.materials)
      if (stock("m" + m.id) <= m.min)
        a.push({ text: m.name + " · Tồn dưới mức tối thiểu", page: "stock" });
    for (let k of ["receipts", "issues", "checks"])
      for (let n of db[k].filter((n) => n.state === "draft"))
        a.push({ text: n.code + (k === "checks" ? " · Chờ kiểm đếm" : " · Chờ xác nhận"), page: k });
  }
  return a;
}

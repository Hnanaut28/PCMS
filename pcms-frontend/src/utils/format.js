"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const e = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
const num = (v) => Number(v) || 0,
  sum = (a, f) => a.reduce((s, x) => s + num(f(x)), 0),
  fmt = (v) => num(v).toLocaleString("vi-VN", { maximumFractionDigits: 3 }),
  money = (v) => fmt(Math.round(num(v))) + " ₫";
const date = () =>
    new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }),
  dayOffset = (n) => {
    let d = new Date();
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  },
  mon = () => date().slice(0, 7),
  dt = (v) => (v ? v.split("-").reverse().join("/") : "—"),
  monthLabel = (m) => (m ? m.slice(5) + "/" + m.slice(0, 4) : "—");

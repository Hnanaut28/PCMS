"use strict";
async function api(url, body) {
  let response;
  try {
    response = await fetch("/api/" + url, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "X-PCMS": "v8" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw Error("Không thể kết nối máy chủ.");
  }
  if (response.status === 401) {
    reset(true);
    throw Error("Phiên đã hết hạn.");
  }
  if (response.status === 403)
    throw Error("Bạn không có quyền thực hiện thao tác này.");
  if (response.status === 409) {
    closeModal();
    await refresh();
    toast("Dữ liệu đã thay đổi. Mở lại biểu mẫu để kiểm tra.");
    throw Error("Dữ liệu đã thay đổi.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Error(data?.message || "Thao tác không thành công.");
  return data;
}

async function commit(name, values) {
  const result = await api("commands/" + name, {
    ...values,
    version: db.version,
  });
  db = result.data;
  return result.id;
}

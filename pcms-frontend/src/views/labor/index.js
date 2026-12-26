"use strict";
const laborView = {
  columns: ["Bộ phận","Đơn vị"],
  description: "Ghi nhận số công và đơn giá theo kế hoạch.",
  fields(c) {
    return [
      field(
        "Bộ phận",
        "department",
        input("department", c?.department || "", "text", "required"),
      ),
    ];
  },
};

function laborPage() {
  return costPage("labor");
}
